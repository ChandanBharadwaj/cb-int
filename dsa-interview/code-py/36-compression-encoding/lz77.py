"""LZ77: replace a repeated stretch by a pointer (distance, length) to its earlier copy.

Mirrors code/36-compression-encoding/Lz77.java and page 36 #lz77.
Python difference: tokens are a NamedTuple with a custom __str__ so the printed token list
matches the Java toString; the search is the same brute-force window scan (real compressors,
including zlib, find candidates through a hash table of 3-byte prefixes).
"""
from __future__ import annotations

import random
from typing import NamedTuple

MIN_MATCH = 3   # a shorter copy costs more than the literals it replaces


class Token(NamedTuple):
    distance: int     # 0 means a literal
    length: int
    literal: str

    @staticmethod
    def lit(c: str) -> Token:
        return Token(0, 1, c)

    @staticmethod
    def match(distance: int, length: int) -> Token:
        return Token(distance, length, "\0")

    def is_match(self) -> bool:
        return self.distance > 0

    def __str__(self) -> str:
        return f"<{self.distance},{self.length}>" if self.is_match() else self.literal


def show(tokens: list[Token]) -> str:
    return "[" + ", ".join(map(str, tokens)) + "]"


def compress(s: str, window: int, max_length: int) -> list[Token]:
    out: list[Token] = []
    pos = 0
    while pos < len(s):
        best_len = best_dist = 0
        for start in range(max(0, pos - window), pos):   # every place the copy could begin
            length = 0
            # start + length may run past pos: the copy may overlap what it is writing
            while length < max_length and pos + length < len(s) and s[start + length] == s[pos + length]:
                length += 1
            if length >= best_len and length > 0:        # >= prefers the nearest copy
                best_len, best_dist = length, pos - start
        if best_len >= MIN_MATCH:
            out.append(Token.match(best_dist, best_len))
            pos += best_len
        else:
            out.append(Token.lit(s[pos]))
            pos += 1
    return out


def decompress(tokens: list[Token]) -> str:
    out: list[str] = []
    for t in tokens:
        if not t.is_match():
            out.append(t.literal)
            continue
        start = len(out) - t.distance
        for i in range(t.length):                         # one at a time: a copy may read what it just wrote
            out.append(out[start + i])
    return "".join(out)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    text = "to be or not to be"
    t = compress(text, 32, 258)
    assert show(t) == "[t, o,  , b, e,  , o, r,  , n, o, t,  , <13,5>]", show(t)
    assert decompress(t) == text

    # Overlapping copy: "go back 1, copy 9" writes the same character nine more times.
    run = compress("aaaaaaaaaa", 32, 258)
    assert show(run) == "[a, <1,9>]", show(run)
    assert decompress(run) == "aaaaaaaaaa"
    assert show(compress("abababababab", 32, 258)) == "[a, b, <2,10>]"

    # A window that is too small cannot see the earlier copy.
    assert not any(k.is_match() for k in compress(text, 8, 258)), "13 back is outside a window of 8"
    assert len(compress("abcdefgh", 32, 258)) == 8, "no repeats, so only literals"
    assert compress("", 32, 258) == [] and decompress([]) == ""

    # Round trip on random text over a small alphabet with several window sizes.
    rnd = random.Random(36)
    for _ in range(200):
        s = "".join(rnd.choice("abc") for _ in range(rnd.randrange(300)))
        window, max_len = 1 + rnd.randrange(64), 3 + rnd.randrange(30)
        tokens = compress(s, window, max_len)
        for k in tokens:
            assert not k.is_match() or (k.distance <= window and MIN_MATCH <= k.length <= max_len)
        assert decompress(tokens) == s, f"round trip failed for {s}"

    # Repetitive input shrinks to few tokens.
    log = "GET /api/users 200\n" * 50
    n_tokens = len(compress(log, 4096, 258))
    assert n_tokens < 30, f"950 characters should need under 30 tokens, got {n_tokens}"
    print(f'Lz77: all checks passed. "{text}" -> {show(t)}; 950-char log -> {n_tokens} tokens')
