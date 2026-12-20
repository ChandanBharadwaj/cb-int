"""Binary buddy allocator, the scheme the Linux kernel uses for physical pages.

Mirrors code/41-memory-management/BuddyAllocator.java and page 41 #buddy.
Memory is 2^max_order units. Every block has 2^order units and starts at a multiple of its
size; its buddy's address is addr XOR size. Freeing merges a block with its buddy whenever the
buddy is free too, and keeps merging upward. Python differences: Java's TreeSet per order
becomes a plain set, and pollFirst() becomes min() + remove (O(n), fine at this size; a heapq
per order with lazy deletion would make it O(log n)). The allocator manages addresses only; there is
no backing memory, exactly as in the Java. Java's free(addr) is named release(addr) here, because
self.free is the list of free sets.
"""
from __future__ import annotations

import random


def order_for(n: int) -> int:
    """Smallest k with 2^k >= n."""
    return max(0, (n - 1).bit_length())


class BuddyAllocator:
    def __init__(self, max_order: int) -> None:
        self.max_order = max_order
        self.free: list[set[int]] = [set() for _ in range(max_order + 1)]   # free[k] = starts of free 2^k blocks
        self.free[max_order].add(0)                   # one block covers everything
        self.order_of = [-1] * (1 << max_order)       # order of the allocated block at each start

    def alloc(self, n: int) -> int:
        """Returns the start of a block of at least n units, or -1."""
        want = k = order_for(n)
        while k <= self.max_order and not self.free[k]:
            k += 1                                    # smallest free block that is big enough
        if k > self.max_order:
            return -1
        addr = min(self.free[k])
        self.free[k].remove(addr)
        while k > want:                               # split in half until it fits
            k -= 1
            self.free[k].add(addr + (1 << k))         # the upper half becomes a free buddy
        self.order_of[addr] = want
        return addr

    def release(self, addr: int) -> None:             # `free` is the list of free sets
        k = self.order_of[addr]
        if k < 0:
            raise ValueError(f"not allocated: {addr}")
        self.order_of[addr] = -1
        while k < self.max_order:
            buddy = addr ^ (1 << k)                   # flip the bit worth 2^k
            if buddy not in self.free[k]:
                break                                 # buddy busy or split: stop merging
            self.free[k].remove(buddy)
            addr = min(addr, buddy)                   # the merged block starts at the lower one
            k += 1
        self.free[k].add(addr)

    def free_units(self) -> int:
        return sum(len(s) << k for k, s in enumerate(self.free))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert order_for(1) == 0 and order_for(5) == 3 and order_for(8) == 3 and order_for(9) == 4

    b = BuddyAllocator(6)                             # 64 units
    a = b.alloc(12)                                   # 16-unit block: 64 -> 32 + 32 -> 16 + 16
    assert a == 0 and 32 in b.free[5] and 16 in b.free[4]
    c = b.alloc(5)                                    # 8 units: split the 16 at 16
    assert c == 16 and 24 in b.free[3]
    d = b.alloc(20)                                   # 32 units: the free half at 32
    assert d == 32 and b.free_units() == 8
    assert b.alloc(9) == -1, "8 units free, request rounds up to 16"
    assert b.alloc(7) == 24                           # the last 8 units

    # Internal fragmentation: 12 + 5 + 20 + 7 = 44 units asked, 64 handed out.
    b.release(c)                                      # buddy of 16 (size 8) is 24: busy, no merge
    assert 16 in b.free[3] and not b.free[4]
    b.release(24)                                     # 24's buddy 16 is free: merge to 16..31
    assert not b.free[3] and 16 in b.free[4]
    b.release(a)                                      # 0's buddy 16 free: merge to 0..31; 32 busy
    assert 0 in b.free[5] and not b.free[6]
    b.release(d)                                      # 32's buddy 0 free: back to one block
    assert 0 in b.free[6] and b.free_units() == 64

    # Random churn: freeing everything always restores the single top block.
    r = random.Random(41)
    big = BuddyAllocator(10)
    live: list[int] = []
    for _ in range(5000):
        if not live or r.randrange(3) > 0:
            x = big.alloc(1 + r.randrange(40))
            if x >= 0:
                live.append(x)
        else:
            big.release(live.pop(r.randrange(len(live))))
    for x in live:
        big.release(x)
    assert 0 in big.free[10] and big.free_units() == 1024
    print("BuddyAllocator: OK (splits and merges by XOR; 5,000 random operations end in one block)")
