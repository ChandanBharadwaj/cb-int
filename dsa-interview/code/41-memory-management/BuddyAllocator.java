import java.util.TreeSet;

/**
 * Binary buddy allocator, the scheme the Linux kernel uses for physical pages.
 * Memory is 2^maxOrder units. Every block has a size of 2^order units and starts at a
 * multiple of its size. A block's buddy is the other half of the block it was split from,
 * and its address is addr XOR size: one bit flipped. Freeing merges a block with its
 * buddy whenever the buddy is free too, and keeps merging upward.
 */
public class BuddyAllocator {
    final int maxOrder;
    final TreeSet<Integer>[] free;                     // free[k] = start addresses of free 2^k blocks
    final int[] orderOf;                               // order of the allocated block at each start, or -1

    @SuppressWarnings("unchecked")
    BuddyAllocator(int maxOrder) {
        this.maxOrder = maxOrder;
        free = new TreeSet[maxOrder + 1];
        for (int k = 0; k <= maxOrder; k++) free[k] = new TreeSet<>();
        free[maxOrder].add(0);                         // one block covers everything
        orderOf = new int[1 << maxOrder];
        java.util.Arrays.fill(orderOf, -1);
    }

    /** Smallest k with 2^k >= n. */
    static int orderFor(int n) { int k = 0; while ((1 << k) < n) k++; return k; }

    /** Returns the start of a block of at least n units, or -1. */
    int alloc(int n) {
        int want = orderFor(n), k = want;
        while (k <= maxOrder && free[k].isEmpty()) k++; // smallest free block that is big enough
        if (k > maxOrder) return -1;
        int addr = free[k].pollFirst();
        while (k > want) {                             // split in half until it fits
            k--;
            free[k].add(addr + (1 << k));              // the upper half becomes a free buddy
        }
        orderOf[addr] = want;
        return addr;
    }

    void free(int addr) {
        int k = orderOf[addr];
        if (k < 0) throw new IllegalArgumentException("not allocated: " + addr);
        orderOf[addr] = -1;
        while (k < maxOrder) {
            int buddy = addr ^ (1 << k);               // flip the bit worth 2^k
            if (!free[k].remove(buddy)) break;         // buddy busy or split: stop merging
            addr = Math.min(addr, buddy);              // the merged block starts at the lower one
            k++;
        }
        free[k].add(addr);
    }

    int freeUnits() { int s = 0; for (int k = 0; k <= maxOrder; k++) s += free[k].size() << k; return s; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;          // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert orderFor(1) == 0 && orderFor(5) == 3 && orderFor(8) == 3 && orderFor(9) == 4;

        BuddyAllocator b = new BuddyAllocator(6);      // 64 units
        int a = b.alloc(12);                           // 16-unit block: 64 -> 32 + 32 -> 16 + 16
        assert a == 0 && b.free[5].contains(32) && b.free[4].contains(16);
        int c = b.alloc(5);                            // 8 units: split the 16 at 16
        assert c == 16 && b.free[3].contains(24);
        int d = b.alloc(20);                           // 32 units: the free half at 32
        assert d == 32 && b.freeUnits() == 8;
        assert b.alloc(9) == -1 : "8 units free, request rounds up to 16";
        assert b.alloc(7) == 24;                       // the last 8 units

        // Internal fragmentation: 12 + 5 + 20 + 7 = 44 units asked, 64 handed out.
        b.free(c);                                     // buddy of 16 (size 8) is 24: busy, no merge
        assert b.free[3].contains(16) && b.free[4].isEmpty();
        b.free(24);                                    // 24's buddy 16 is free: merge to 16..31
        assert b.free[3].isEmpty() && b.free[4].contains(16);
        b.free(a);                                     // 0's buddy 16 free: merge to 0..31; 32 busy
        assert b.free[5].contains(0) && b.free[6].isEmpty();
        b.free(d);                                     // 32's buddy 0 free: back to one block
        assert b.free[6].contains(0) && b.freeUnits() == 64;

        // Random churn: freeing everything always restores the single top block.
        java.util.Random r = new java.util.Random(41);
        BuddyAllocator big = new BuddyAllocator(10);
        java.util.List<Integer> live = new java.util.ArrayList<>();
        for (int i = 0; i < 5000; i++) {
            if (live.isEmpty() || r.nextInt(3) > 0) { int x = big.alloc(1 + r.nextInt(40)); if (x >= 0) live.add(x); }
            else big.free(live.remove(r.nextInt(live.size())));
        }
        for (int x : live) big.free(x);
        assert big.free[10].contains(0) && big.freeUnits() == 1024;
        System.out.println("BuddyAllocator: all checks passed");
    }
}
