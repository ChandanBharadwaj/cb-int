"""Write-ahead log: records framed as [4-byte length][4-byte CRC-32][payload]; replay stops at damage.

Mirrors code/30-storage-engines/WriteAheadLog.java and page 30 #wal.
Python differences: struct.pack(">iI") writes the same big-endian header as ByteBuffer, and
zlib.crc32 is the same CRC-32 as java.util.zip.CRC32 (Python returns it unsigned).
"""
from __future__ import annotations

import struct
import zlib

HEADER = struct.Struct(">iI")   # signed length (so a damaged one can read as negative), CRC-32


class WriteAheadLog:
    def __init__(self) -> None:
        self._file = bytearray()   # the "file" lives in memory so the test can cut and corrupt it

    def append(self, record: str) -> None:
        payload = record.encode("utf-8")
        self._file += HEADER.pack(len(payload), zlib.crc32(payload))
        self._file += payload
        # A real log now calls os.fsync (or batches appends into one fsync) before "committed".

    def bytes(self) -> bytes:
        return bytes(self._file)


def replay(log: bytes) -> list[str]:
    """Recovery: every complete, undamaged record, in order. Stop at the first bad one."""
    out: list[str] = []
    pos = 0
    while len(log) - pos >= HEADER.size:
        length, expected = HEADER.unpack_from(log, pos)
        pos += HEADER.size
        if length < 0 or length > len(log) - pos:   # torn write: the crash cut this record short
            break
        payload = log[pos:pos + length]
        pos += length
        if zlib.crc32(payload) != expected:         # damaged bytes: trust nothing from here on
            break
        out.append(payload.decode("utf-8"))
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    wal = WriteAheadLog()
    wal.append("PUT user:1 alice")
    wal.append("PUT user:2 bob")
    wal.append("DEL user:1")
    log = wal.bytes()

    # 1. A clean log replays completely and in order.
    assert replay(log) == ["PUT user:1 alice", "PUT user:2 bob", "DEL user:1"]
    assert replay(b"") == []

    # 2. Crash in the middle of the last append: every possible cut point keeps a clean prefix.
    third_start = len(log) - (8 + len("DEL user:1"))
    for cut in range(third_start, len(log)):
        got = replay(log[:cut])
        assert got == ["PUT user:1 alice", "PUT user:2 bob"], f"cut at {cut} gave {got}"

    # 3. A flipped bit inside the second record: replay keeps the first record and stops.
    damaged = bytearray(log)
    damaged[8 + len("PUT user:1 alice") + 8 + 3] ^= 0x40
    assert replay(bytes(damaged)) == ["PUT user:1 alice"], "must stop at the damaged record"

    # 4. Replaying into a map rebuilds the state that was in memory.
    memtable: dict[str, str] = {}
    for rec in replay(log):
        op, key, *rest = rec.split(" ", 2)
        if op == "PUT":
            memtable[key] = rest[0]
        else:
            memtable.pop(key, None)
    assert memtable == {"user:2": "bob"}, memtable

    print(f"WriteAheadLog: OK ({len(log)} bytes, 3 records, torn and damaged tails handled)")
