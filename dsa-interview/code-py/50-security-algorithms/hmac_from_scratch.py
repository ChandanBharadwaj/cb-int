"""FOR LEARNING ONLY. HMAC-SHA256 built from hashlib, checked against the hmac module and RFC 4231.

Mirrors code/50-security-algorithms/HmacFromScratch.java and page 50 #mac and #timing.
In production call hmac.new(key, msg, hashlib.sha256) (or hmac.digest) and compare tags with
hmac.compare_digest. Never ship a hand-rolled HMAC.

  HMAC(K, m) = H((K' xor opad) || H((K' xor ipad) || m))
    K'   = K padded with zeros to the block size (64 bytes for SHA-256), or H(K) padded if K is longer
    ipad = 0x36 repeated, opad = 0x5c repeated

Python note: hmac.compare_digest is the constant-time compare (Java: MessageDigest.isEqual).
The hand-written loop below shows the idea, but in pure Python the interpreter's own timing
noise dwarfs it, so always use compare_digest; `==` on bytes stops at the first difference.
"""
from __future__ import annotations

import hashlib
import hmac

BLOCK = 64                                      # SHA-256 block size in bytes


def hmac_sha256(key: bytes, msg: bytes) -> bytes:
    if len(key) > BLOCK:
        key = hashlib.sha256(key).digest()      # long keys are hashed first
    k = key.ljust(BLOCK, b"\0")                 # then padded with zeros
    inner = bytes(b ^ 0x36 for b in k)
    outer = bytes(b ^ 0x5C for b in k)
    return hashlib.sha256(outer + hashlib.sha256(inner + msg).digest()).digest()   # two nested hashes


def constant_time_equals(a: bytes, b: bytes) -> bool:
    """Looks at every byte, whatever differs (the idea behind hmac.compare_digest)."""
    if len(a) != len(b):
        return False                            # lengths of tags are public
    diff = 0
    for x, y in zip(a, b):
        diff |= x ^ y
    return diff == 0


def early_exit_equals(a: bytes, b: bytes) -> bool:
    """The leaky version: returns at the first difference, so the time reveals the matching prefix."""
    if len(a) != len(b):
        return False
    for x, y in zip(a, b):
        if x != y:
            return False
    return True


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    msg = b"amount=100&to=alice"
    keys = [b"k", b"a-32-byte-secret-key-for-hmac!!!", bytes(64), bytes(100)]
    for key in keys:                            # hand-rolled == library for short, exact and long keys
        assert hmac_sha256(key, msg) == hmac.new(key, msg, hashlib.sha256).digest()

    # RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?"
    tc2 = hmac_sha256(b"Jefe", b"what do ya want for nothing?").hex()
    assert tc2 == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843", tc2

    key = keys[1]
    tag = hmac.digest(key, msg, "sha256")
    forged = hmac.digest(key, b"amount=900&to=alice", "sha256")
    assert constant_time_equals(tag, bytes(tag)) and not constant_time_equals(tag, forged)
    assert hmac.compare_digest(tag, bytes(tag)) and not hmac.compare_digest(tag, forged)
    assert early_exit_equals(tag, bytes(tag)) and not early_exit_equals(tag, forged)
    assert not constant_time_equals(tag, tag[:16])
    print(f"HmacFromScratch: OK (matches hmac module and RFC 4231 case 2: {tc2[:16]}...)")
