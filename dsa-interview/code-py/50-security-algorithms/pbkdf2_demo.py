"""FOR LEARNING ONLY. PBKDF2-HMAC-SHA256 by hand, checked against hashlib.pbkdf2_hmac; plus scrypt.

Mirrors code/50-security-algorithms/Pbkdf2Demo.java and page 50 #passwords.
In a real Python app use a vetted password hasher (argon2-cffi, bcrypt, or Django's/passlib's
hashers); never invent a stored format yourself. The standard library offers the primitives:
hashlib.pbkdf2_hmac, hashlib.scrypt (when Python is built against OpenSSL, as usual), secrets
for salts, and hmac.compare_digest for the comparison.

PBKDF2-HMAC-SHA256, one 32-byte block:
  U1 = HMAC(password, salt || 00 00 00 01),  Ui = HMAC(password, U(i-1)),  result = U1 xor ... xor Uc
Each guess costs the attacker c HMACs, exactly as it costs you. Python difference: the timing
line is folded into the final "OK" line.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import time


def by_hand(password: bytes, salt: bytes, iterations: int) -> bytes:
    keyed = hmac.new(password, digestmod=hashlib.sha256)  # key schedule done once, then copied
    mac = keyed.copy()
    mac.update(salt + b"\x00\x00\x00\x01")                # block index 1, big-endian
    u = mac.digest()
    out = int.from_bytes(u, "big")
    for _ in range(1, iterations):
        mac = keyed.copy()
        mac.update(u)
        u = mac.digest()
        out ^= int.from_bytes(u, "big")                   # XOR 32 bytes at once as one big int
    return out.to_bytes(32, "big")


def hash_for_storage(password: str, iterations: int) -> str:
    """Stored form: iterations$salt$hash, all public except the password."""
    salt = secrets.token_bytes(16)                        # a fresh random salt per user
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    return f"{iterations}${base64.b64encode(salt).decode()}${base64.b64encode(h).decode()}"


def verify(password: str, stored: str) -> bool:
    iterations, salt, want = stored.split("$")
    got = hashlib.pbkdf2_hmac("sha256", password.encode(), base64.b64decode(salt), int(iterations))
    return hmac.compare_digest(got, base64.b64decode(want))   # constant-time compare


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    salt = b"NaCl-per-user-01"
    for c in (1, 2, 1000):                                # the definition above is what hashlib computes
        assert hashlib.pbkdf2_hmac("sha256", b"hunter2", salt, c) == by_hand(b"hunter2", salt, c)

    a = hash_for_storage("correct horse", 10_000)
    b = hash_for_storage("correct horse", 10_000)
    assert a != b                                         # same password, different salt, different record
    assert verify("correct horse", a) and verify("correct horse", b)
    assert not verify("correct horsE", a)

    # scrypt is memory-hard as well as slow (n=2**14, r=8 needs 16 MiB per guess).
    if hasattr(hashlib, "scrypt"):
        s1 = hashlib.scrypt(b"correct horse", salt=salt, n=2**14, r=8, p=1, dklen=32)
        assert s1 == hashlib.scrypt(b"correct horse", salt=salt, n=2**14, r=8, p=1, dklen=32)
        assert s1 != hashlib.scrypt(b"correct horse", salt=salt[::-1], n=2**14, r=8, p=1, dklen=32)

    # Timing: the cost grows linearly with the iteration count, for you and for the attacker.
    t0 = time.perf_counter()
    hashlib.pbkdf2_hmac("sha256", b"x", salt, 60_000)
    t1 = time.perf_counter()
    hashlib.pbkdf2_hmac("sha256", b"x", salt, 600_000)
    t2 = time.perf_counter()
    print(f"Pbkdf2Demo: OK (by hand == hashlib; 60,000 iterations {(t1 - t0) * 1000:.0f} ms, "
          f"600,000 iterations {(t2 - t1) * 1000:.0f} ms on this machine)")
