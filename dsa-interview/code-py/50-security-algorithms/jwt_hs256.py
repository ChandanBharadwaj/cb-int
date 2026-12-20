"""FOR LEARNING ONLY. A minimal HS256 JWT signer, and a verifier that makes the checks libraries make.

Mirrors code/50-security-algorithms/JwtHs256.java and page 50 #jwt.
In real Python code use a maintained library (PyJWT: jwt.decode(token, key, algorithms=["HS256"],
audience=..., issuer=...)), and always pass the allowed algorithms. The verifier here PINS the
algorithm: it never lets the token's header choose how it is checked.
Python differences: the JDK has no JSON parser, so the Java file carries a tiny one; Python
uses json.loads. base64 needs care: urlsafe_b64decode wants padding and by default SKIPS
characters outside the alphabet, so decoding goes through b64decode(..., altchars=b"-_",
validate=True) after re-adding the padding. hmac.compare_digest is the constant-time compare.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json


def b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64d(s: str) -> bytes:
    return base64.b64decode(s + "=" * (-len(s) % 4), altchars=b"-_", validate=True)


def b64(json_text: str) -> str:
    return b64e(json_text.encode())


def _hmac(key: bytes, data: str) -> bytes:
    return hmac.new(key, data.encode("ascii"), hashlib.sha256).digest()


def sign(header_json: str, claims_json: str, key: bytes) -> str:
    signing_input = b64(header_json) + "." + b64(claims_json)
    return signing_input + "." + b64e(_hmac(key, signing_input))


def verify(jwt: str, key: bytes, issuer: str, audience: str, now_sec: int) -> str:
    """Returns "ok" or the reason the token is rejected."""
    if len(key) < 32:
        return "key shorter than 256 bits"                     # HS256 needs a 256-bit secret
    p = jwt.split(".")
    if len(p) != 3:
        return "not three parts"
    header = json.loads(b64d(p[0]))
    if header.get("alg") != "HS256":
        return f"alg not allowed: {header.get('alg')}"         # pinned
    if not hmac.compare_digest(_hmac(key, p[0] + "." + p[1]), b64d(p[2])):
        return "bad signature"                                 # constant time
    c = json.loads(b64d(p[1]))                                 # only now trust it
    skew = 60                                                  # seconds of clock tolerance
    exp = c.get("exp")
    if not isinstance(exp, int) or isinstance(exp, bool):
        return "no exp"
    if now_sec > exp + skew:
        return "expired"
    nbf = c.get("nbf")
    if isinstance(nbf, int) and now_sec + skew < nbf:
        return "not yet valid"
    if c.get("iss") != issuer:
        return "wrong issuer"
    aud = c.get("aud")
    if not (aud == audience or (isinstance(aud, list) and audience in aud)):
        return "wrong audience"
    return "ok"


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    key = b"0123456789abcdef0123456789abcdef"                  # 32 bytes
    hdr = '{"alg":"HS256","typ":"JWT"}'
    now = 1_800_000_000
    claims = '{"sub":"42","iss":"https://auth.example","aud":"orders-api","exp":%d}' % (now + 600)
    good = sign(hdr, claims, key)
    iss, aud = "https://auth.example", "orders-api"
    assert verify(good, key, iss, aud, now) == "ok"

    # payload edited (sub 42 -> 1), signature kept
    parts = good.split(".")
    edited = parts[0] + "." + b64(claims.replace('"42"', '"1"')) + "." + parts[2]
    assert verify(edited, key, iss, aud, now) == "bad signature"

    # alg=none with an empty signature
    none = b64('{"alg":"none"}') + "." + b64(claims) + "."
    assert verify(none, key, iss, aud, now).startswith("alg not allowed")

    # algorithm confusion: header says RS256; a verifier that trusted the header would pick another check
    rs = sign('{"alg":"RS256"}', claims, key)
    assert verify(rs, key, iss, aud, now).startswith("alg not allowed")

    assert verify(good, key, iss, aud, now + 600 + 61) == "expired"
    assert verify(good, key, iss, aud, now + 600 + 59) == "ok"            # skew
    assert verify(good, key, iss, "billing-api", now) == "wrong audience"
    assert verify(good, key, "https://evil.example", aud, now) == "wrong issuer"
    assert verify(good, b"short", iss, aud, now) == "key shorter than 256 bits"
    listed = sign(hdr, claims.replace('"orders-api"', '["web","orders-api"]'), key)
    assert verify(listed, key, iss, aud, now) == "ok"
    no_exp = sign(hdr, '{"iss":"https://auth.example","aud":"orders-api"}', key)
    assert verify(no_exp, key, iss, aud, now) == "no exp"

    # Python-specific: a lenient decoder would ignore junk characters; the strict one refuses them.
    try:
        b64d("ab!c")
        raise AssertionError("non-alphabet characters must be refused")
    except ValueError:                                         # binascii.Error is a ValueError
        pass
    print("JwtHs256: OK (pinned alg, tampering, alg=none, RS256 confusion, exp/skew, iss, aud, key length)")
