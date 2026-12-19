import java.util.Random;

/**
 * LeetCode 382 — Linked List Random Node. Reservoir sampling with a reservoir of one.
 * Mirrors pages/43-randomized-algorithms.html#lc382.
 */
public class LinkedListRandomNode {

    static class ListNode { int val; ListNode next; ListNode(int v, ListNode n) { val = v; next = n; } }

    static class Solution {
        private final ListNode head;
        private final Random rnd;
        Solution(ListNode head) { this(head, new Random()); }
        Solution(ListNode head, Random rnd) { this.head = head; this.rnd = rnd; }

        public int getRandom() {
            int chosen = 0, seen = 0;
            for (ListNode cur = head; cur != null; cur = cur.next) {
                seen++;
                if (rnd.nextInt(seen) == 0) chosen = cur.val;   // keep the i-th node with chance 1/i
            }
            return chosen;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        ListNode head = new ListNode(1, new ListNode(2, new ListNode(3, new ListNode(4, null))));
        Solution s = new Solution(head, new Random(7));
        int[] count = new int[5];
        int runs = 40_000;
        for (int i = 0; i < runs; i++) count[s.getRandom()]++;
        for (int v = 1; v <= 4; v++) assert Math.abs(count[v] - runs / 4) < 500 : v + " " + count[v];
        assert new Solution(new ListNode(9, null)).getRandom() == 9;
        System.out.println("LinkedListRandomNode: OK");
    }
}
