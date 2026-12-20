"""FOR LEARNING ONLY. Authenticated encryption with the standard library: a toy, NOT AES-GCM.

Mirrors code/50-security-algorithms/AesGcmDemo.java and page 50 #symmetric.

  ****************************************************************************************
  *  Do not use this file to protect real data. Python's standard library has no AES and  *
  *  no AEAD cipher. Real code uses the `cryptography` package:                           *
  *                                                                                       *
  *      from cryptography.hazmat.primitives.ciphers.aead import AESGCM                   *
  *      key = AESGCM.generate_key(bit_length=256)                                        *
  *      nonce = os.urandom(12)                    # fresh per message, never reused      *
  *      box = nonce + AESGCM(key).encrypt(nonce, plain, aad)   # ciphertext || 16-byte tag *
  *      AESGCM(key).decrypt(box[:12], box[12:], aad)  # raises InvalidTag if anything changed *
  ****************************************************************************************

The Java file uses the JDK's AES-GCM. To run the same checks without a third-party package,
this file builds the same SHAPE from stdlib parts: a keystream from HMAC-SHA256(enc_key,
nonce || counter) XORed with the plaintext (counter mode, like the CTR inside GCM), then
encrypt-then-MAC with HMAC-SHA256(mac_key, len(aad) || aad || nonce || ciphertext) truncated
to 16 bytes (the job GCM's GHASH tag does). Same stored layout: nonce (12) || ciphertext ||
tag (16). Same lessons: a changed bit, tag, AAD or key is rejected, and reusing a nonce with
the same key leaks p1 xor p2. It is slower than AES-GCM, has had no review, and exists only
to make those properties visible.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets

NONCE, TAG = 12, 16


class InvalidTag(Exception):
    """Raised when the tag does not match: the message was changed, or the key/AAD is wrong."""


def _subkeys(key: bytes) -> tuple[bytes, bytes]:
    """Two independent keys from one master key (an HKDF-expand-like step)."""
    return (hmac.new(key, b"toy-enc\x01", hashlib.sha256).digest(),
            hmac.new(key, b"toy-mac\x01", hashlib.sha256).digest())


def _keystream_xor(enc_key: bytes, nonce: bytes, data: bytes) -> bytes:
    out = bytearray()
    for block in range(0, len(data), 32):
        pad = hmac.new(enc_key, nonce + (block // 32).to_bytes(4, "big"), hashlib.sha256).digest()
        out += bytes(a ^ b for a, b in zip(data[block:block + 32], pad))
    return bytes(out)


def _tag(mac_key: bytes, nonce: bytes, ct: bytes, aad: bytes) -> bytes:
    msg = len(aad).to_bytes(8, "big") + aad + nonce + ct   # length prefix: aad and ct cannot be shifted
    return hmac.new(mac_key, msg, hashlib.sha256).digest()[:TAG]


def encrypt_with_nonce(key: bytes, nonce: bytes, plain: bytes, aad: bytes) -> bytes:
    """ciphertext || tag. Never call this twice with the same key and nonce."""
    enc_key, mac_key = _subkeys(key)
    ct = _keystream_xor(enc_key, nonce, plain)
    return ct + _tag(mac_key, nonce, ct, aad)


def encrypt(key: bytes, plain: bytes, aad: bytes) -> bytes:
    nonce = secrets.token_bytes(NONCE)                      # fresh random 96-bit nonce per message
    return nonce + encrypt_with_nonce(key, nonce, plain, aad)


def decrypt(key: bytes, box: bytes, aad: bytes) -> bytes:
    nonce, ct, tag = box[:NONCE], box[NONCE:-TAG], box[-TAG:]
    enc_key, mac_key = _subkeys(key)
    if not hmac.compare_digest(_tag(mac_key, nonce, ct, aad), tag):   # verify BEFORE decrypting
        raise InvalidTag("message, tag, AAD or key does not match")
    return _keystream_xor(enc_key, nonce, ct)


def rejected(key: bytes, box: bytes, aad: bytes) -> bool:
    try:
        decrypt(key, box, aad)
        return False
    except InvalidTag:
        return True


class OneShotEncryptor:
    """Like a JDK Cipher in ENCRYPT_MODE: refuses a second message under the same key and nonce."""

    def __init__(self, key: bytes, nonce: bytes) -> None:
        self._key, self._nonce, self._used = key, nonce, False

    def do_final(self, plain: bytes, aad: bytes = b"") -> bytes:
        if self._used:
            raise RuntimeError("key and nonce already used: pick a new nonce")
        self._used = True
        return encrypt_with_nonce(self._key, self._nonce, plain, aad)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    key = secrets.token_bytes(32)
    plain = "IBAN DE89 3704 0044 0532 0130 00".encode()
    aad = b"customer:42"

    box = encrypt(key, plain, aad)
    assert len(box) == NONCE + len(plain) + TAG             # counter mode keeps the length; the tag adds 16
    assert decrypt(key, box, aad) == plain
    assert encrypt(key, plain, aad) != box                  # new nonce, new ciphertext

    flipped = bytearray(box)
    flipped[NONCE + 3] ^= 1                                 # change one ciphertext bit
    assert rejected(key, bytes(flipped), aad)
    bad_tag = bytearray(box)
    bad_tag[-1] ^= 1                                        # change the tag
    assert rejected(key, bytes(bad_tag), aad)
    assert rejected(key, box, b"customer:43")               # moved to another row
    assert rejected(secrets.token_bytes(32), box, aad)      # wrong key

    # Why nonce reuse is catastrophic: counter mode XORs the same keystream, so c1 xor c2 = p1 xor p2.
    nonce = bytes(NONCE)
    p1, p2 = b"attack at dawn!!", b"retreat at noon!"
    c1, c2 = encrypt_with_nonce(key, nonce, p1, b""), encrypt_with_nonce(key, nonce, p2, b"")
    assert all(c1[i] ^ c2[i] == p1[i] ^ p2[i] for i in range(len(p1)))

    # The JDK refuses a second doFinal on the same Cipher object; the toy guard does the same.
    enc = OneShotEncryptor(key, nonce)
    enc.do_final(p1)
    try:
        enc.do_final(p2)
        raise AssertionError("reuse must be refused")
    except RuntimeError:
        pass
    print("AesGcmDemo: OK (stdlib toy, not AES: tamper, wrong AAD and wrong key rejected; nonce reuse leaks p1^p2)")
