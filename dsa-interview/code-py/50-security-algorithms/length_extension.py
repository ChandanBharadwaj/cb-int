"""FOR LEARNING ONLY. Why tag = SHA-256(secret || message) is not a MAC: the length-extension attack.

Mirrors code/50-security-algorithms/LengthExtension.java and page 50 #mac.
SHA-256 is a Merkle-Damgard hash: its output IS its internal state after the last block. An
attacker who knows the tag and the secret's LENGTH (not the secret) can keep hashing from that
state and get a valid tag for message || padding || anything. HMAC is not vulnerable: its
outer hash hides the inner state.
Python differences: hashlib does not expose SHA-256's internal state, so the compression
function is written out here with 32-bit masking (Python ints never wrap). The round
constants are computed exactly with an integer cube root instead of floating-point cbrt.
"""
from __future__ import annotations

import hashlib
import hmac

M32 = 0xFFFFFFFF


def _icbrt(n: int) -> int:
    """floor(cbrt(n)) for a non-negative int, by Newton's method on integers."""
    x = 1 << ((n.bit_length() + 2) // 3)
    while True:
        y = (2 * x + n // (x * x)) // 3
        if y >= x:
            return x
        x = y


def _primes(count: int) -> list[int]:
    out, n = [], 2
    while len(out) < count:
        if all(n % d for d in range(2, int(n ** 0.5) + 1)):
            out.append(n)
        n += 1
    return out


# first 32 bits of the fractional parts of the cube roots of the first 64 primes
K = [_icbrt(p << 96) & M32 for p in _primes(64)]


def _rotr(x: int, n: int) -> int:
    return ((x >> n) | (x << (32 - n))) & M32


def compress(h: list[int], blk: bytes, off: int) -> None:
    """One SHA-256 compression: state = f(state, 64-byte block)."""
    w = [int.from_bytes(blk[off + 4 * i:off + 4 * i + 4], "big") for i in range(16)]
    for i in range(16, 64):
        s0 = _rotr(w[i - 15], 7) ^ _rotr(w[i - 15], 18) ^ (w[i - 15] >> 3)
        s1 = _rotr(w[i - 2], 17) ^ _rotr(w[i - 2], 19) ^ (w[i - 2] >> 10)
        w.append((w[i - 16] + s0 + w[i - 7] + s1) & M32)
    a, b, c, d, e, f, g, hh = h
    for i in range(64):
        t1 = (hh + (_rotr(e, 6) ^ _rotr(e, 11) ^ _rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) & M32
        t2 = ((_rotr(a, 2) ^ _rotr(a, 13) ^ _rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) & M32
        hh, g, f, e, d, c, b, a = g, f, e, (d + t1) & M32, c, b, a, (t1 + t2) & M32
    for i, v in enumerate((a, b, c, d, e, f, g, hh)):
        h[i] = (h[i] + v) & M32


def padding(total_len: int) -> bytes:
    """SHA-256 padding for a message of total_len bytes: 0x80, zeros, 8-byte bit length."""
    zeros = (55 - total_len) % 64
    return b"\x80" + bytes(zeros) + (total_len * 8).to_bytes(8, "big")


def extend(digest: bytes, already_hashed: int, extra: bytes) -> bytes:
    """Continue hashing from a known digest, as if `already_hashed` bytes (padded) came first."""
    h = [int.from_bytes(digest[4 * i:4 * i + 4], "big") for i in range(8)]   # the tag is the state
    total = already_hashed + len(padding(already_hashed)) + len(extra)
    tail = extra + padding(total)
    for off in range(0, len(tail), 64):
        compress(h, tail, off)
    return b"".join(x.to_bytes(4, "big") for x in h)


def sha256(b: bytes) -> bytes:
    return hashlib.sha256(b).digest()


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # our compression function agrees with hashlib's SHA-256 (empty message: one padding block)
    h = [0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19]
    compress(h, padding(0), 0)
    assert b"".join(x.to_bytes(4, "big") for x in h) == sha256(b"")
    assert K[0] == 0x428A2F98 and K[63] == 0xC67178F2

    secret = b"server-secret-16"                     # the attacker never sees this
    msg = b"user=bob&role=user"
    tag = sha256(secret + msg)                       # the naive "MAC"

    # attacker: knows msg, tag and secret length 16; wants to append "&role=admin"
    extra = b"&role=admin"
    known = len(secret) + len(msg)
    forged_msg = msg + padding(known) + extra
    forged_tag = extend(tag, known, extra)

    # the server recomputes SHA-256(secret || forged_msg) and it matches: forgery accepted
    assert sha256(secret + forged_msg) == forged_tag
    assert forged_msg.endswith(b"&role=admin")

    # the same trick against HMAC fails: the HMAC tag is not the state of a hash over secret||msg
    hmac_tag = hmac.digest(secret, msg, "sha256")
    guess = extend(hmac_tag, 64 + len(msg), extra)
    assert hmac.digest(secret, forged_msg, "sha256") != guess
    print("LengthExtension: OK (SHA-256(secret || msg) forged with '&role=admin'; HMAC resists)")
