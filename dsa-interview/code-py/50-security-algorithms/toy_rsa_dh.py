"""FOR LEARNING ONLY. Toy Diffie-Hellman and textbook RSA with Python ints. Never use textbook RSA.

Mirrors code/50-security-algorithms/ToyRsaDh.java and page 50 #dh and #rsa.
Python differences: ints are arbitrary precision, so BigInteger.modPow is the built-in
pow(base, exp, mod) and modInverse is pow(e, -1, phi) (3.8+). The JDK can make a probable
prime; the standard library cannot, so a Miller-Rabin test is written out here (learning only).
NOT reproduced: the Java file ends with RSA-OAEP encryption and RSASSA-PSS signatures from the
JCA. The standard library has no RSA at all; real Python code uses the `cryptography` package
(rsa.generate_private_key, padding.OAEP, padding.PSS) or, better, a higher-level protocol.
"""
from __future__ import annotations

import secrets
from typing import NamedTuple


class Dh(NamedTuple):
    alice_public: int
    bob_public: int
    alice_key: int
    bob_key: int


def diffie_hellman(p: int, g: int, a: int, b: int) -> Dh:
    """Public: p, g, A = g^a mod p, B = g^b mod p.  Secret: a, b.  Shared: B^a = A^b = g^(ab) mod p."""
    A, B = pow(g, a, p), pow(g, b, p)
    return Dh(A, B, pow(B, a, p), pow(A, b, p))


class Rsa(NamedTuple):
    n: int
    e: int
    d: int

    def encrypt(self, m: int) -> int:             # anyone, with the public key
        return pow(m, self.e, self.n)

    def decrypt(self, c: int) -> int:             # only the key owner
        return pow(c, self.d, self.n)

    def sign(self, m: int) -> int:                # only the key owner
        return pow(m, self.d, self.n)

    def verify(self, m: int, s: int) -> bool:
        return pow(s, self.e, self.n) == m % self.n


def keygen(p: int, q: int, e: int) -> Rsa:
    phi = (p - 1) * (q - 1)
    return Rsa(p * q, e, pow(e, -1, phi))         # d * e = 1 (mod phi)


def is_probable_prime(n: int, rounds: int = 40) -> bool:
    """Miller-Rabin with random bases."""
    if n < 4:
        return n in (2, 3)
    if n % 2 == 0:
        return False
    d, s = n - 1, 0
    while d % 2 == 0:
        d, s = d // 2, s + 1
    for _ in range(rounds):
        x = pow(2 + secrets.randbelow(n - 3), d, n)
        if x in (1, n - 1):
            continue
        for _ in range(s - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def probable_prime(bits: int) -> int:
    while True:
        c = secrets.randbits(bits) | (1 << (bits - 1)) | 1    # top bit set: exactly `bits` long; odd
        if is_probable_prime(c):
            return c


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Diffie-Hellman with small numbers: p = 23, g = 5, a = 6, b = 15
    dh = diffie_hellman(23, 5, 6, 15)
    assert dh.alice_public == 8 and dh.bob_public == 19
    assert dh.alice_key == dh.bob_key == 2

    # the same with a 512-bit prime (real DH uses 2048+ bits or an elliptic curve): one pow each side
    assert is_probable_prime(2**127 - 1) and not is_probable_prime(2**128 + 1)
    p = probable_prime(512)
    big = diffie_hellman(p, 2, secrets.randbits(256), secrets.randbits(256))
    assert big.alice_key == big.bob_key

    # textbook RSA: p = 61, q = 53, n = 3233, e = 17, d = 2753
    r = keygen(61, 53, 17)
    assert r.n == 3233 and r.d == 2753
    m = 65
    c = r.encrypt(m)
    assert c == 2790 and r.decrypt(c) == m
    assert r.verify(m, r.sign(m)) and not r.verify(m + 1, r.sign(m))

    # why textbook RSA is broken: deterministic and malleable
    assert r.encrypt(m) == r.encrypt(m)           # same message, same ciphertext
    c2 = c * r.encrypt(2) % r.n                   # attacker multiplies by 2^e
    assert r.decrypt(c2) == m * 2                 # receiver decrypts 130, not 65
    print("ToyRsaDh: OK (toy DH agrees, 512-bit too; textbook RSA is deterministic and malleable)")
