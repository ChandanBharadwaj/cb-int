"""Base-128 varints (Protocol Buffers, LEB128) and zigzag encoding for small negative numbers.

Mirrors code/36-compression-encoding/Varint.java and page 36 #integers.
Python difference: ints have no fixed width, so "as an unsigned 64-bit number" is spelled
value & (2**64 - 1), and reading back a signed long needs an explicit two's-complement step.
"""
from __future__ import annotations

M64 = (1 << 64) - 1


def to_i64(u: int) -> int:
    return u - (1 << 64) if u >> 63 else u


def write(value: int, out: bytearray) -> None:
    """Write value as an unsigned 64-bit number: 7 bits per byte, lowest group first."""
    value &= M64                                # a negative long is its 64-bit two's complement
    while value & ~0x7F:                        # more than 7 bits left
        out.append((value & 0x7F) | 0x80)       # top bit 1 = "more bytes follow"
        value >>= 7
    out.append(value)                           # last byte, top bit 0


def read(data: bytes, pos: int) -> tuple[int, int]:
    """Read one varint at `pos`. Returns (unsigned value, position after it)."""
    value = 0
    for shift in range(0, 64, 7):
        b = data[pos]
        pos += 1
        value |= (b & 0x7F) << shift            # put the 7 payload bits in place
        if not b & 0x80:
            return value & M64, pos             # top bit 0: this was the last byte
    raise ValueError("varint longer than 10 bytes")


def zigzag(n: int) -> int:
    """0, -1, 1, -2, 2 ... -> 0, 1, 2, 3, 4 ...: the sign moves to the lowest bit."""
    return ((n << 1) ^ (n >> 63)) & M64         # n >> 63 is 0 or -1 for a 64-bit n


def unzigzag(z: int) -> int:
    return (z >> 1) ^ -(z & 1)


def encode(value: int) -> bytes:
    out = bytearray()
    write(value, out)
    return bytes(out)


def size(value: int) -> int:
    return len(encode(value))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert encode(1).hex() == "01"
    assert encode(127).hex() == "7f", "127 is the largest one-byte value"
    assert encode(128).hex() == "8001"
    assert encode(300).hex() == "ac02", "the example from the protobuf documentation"
    assert size(16_383) == 2 and size(16_384) == 3
    assert size(2**31 - 1) == 5, "a full 32-bit value costs 5 bytes, one more than fixed width"

    # Without zigzag a negative number has its top bit set, so it needs all 10 bytes.
    assert size(-1) == 10
    assert [zigzag(n) for n in (0, -1, 1, -2, 2)] == [0, 1, 2, 3, 4]
    assert size(zigzag(-1)) == 1 and size(zigzag(-64)) == 1 and size(zigzag(64)) == 2

    cases = [0, 1, -1, 63, -64, 64, 127, 128, 300, -300, 1 << 31, -(1 << 31), (1 << 63) - 1, -(1 << 63)]
    stream = bytearray()
    for v in cases:
        assert unzigzag(zigzag(v)) == v, f"zigzag round trip {v}"
        write(v, stream)                        # plain
        write(zigzag(v), stream)                # zigzag
    pos = 0                                     # varints need no separators: each one says where it ends
    for v in cases:
        raw, pos = read(stream, pos)
        assert to_i64(raw) == v, f"plain round trip {v}"
        z, pos = read(stream, pos)
        assert unzigzag(z) == v, f"zigzag round trip {v}"
    assert pos == len(stream)

    print(f"Varint: all checks passed. 300 -> {encode(300).hex()}, -1 plain -> {size(-1)} bytes, "
          f"-1 zigzag -> {size(zigzag(-1))} byte")
