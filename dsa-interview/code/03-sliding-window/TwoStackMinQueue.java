import java.util.ArrayDeque;
import java.util.Deque;

public class TwoStackMinQueue {

    // A queue that also answers "what is the smallest value inside?" in O(1).
    // It is built from two stacks. Every entry remembers the minimum of itself
    // and everything beneath it in its own stack, so no subtraction is needed.
    private record Entry(int val, int min) {}

    private final Deque<Entry> in = new ArrayDeque<>();    // newest value on top
    private final Deque<Entry> out = new ArrayDeque<>();   // oldest value on top

    public void add(int v) {
        int m = in.isEmpty() ? v : Math.min(v, in.peek().min());
        in.push(new Entry(v, m));
    }

    public int remove() {                 // removes and returns the oldest value
        if (out.isEmpty()) {
            // Flip: pouring one stack into the other reverses the order,
            // so the oldest value ends up on top. Each value is poured once.
            while (!in.isEmpty()) {
                int v = in.pop().val();
                int m = out.isEmpty() ? v : Math.min(v, out.peek().min());
                out.push(new Entry(v, m));
            }
        }
        return out.pop().val();
    }

    public int min() {                    // smallest value currently in the queue
        if (in.isEmpty()) return out.peek().min();
        if (out.isEmpty()) return in.peek().min();
        return Math.min(in.peek().min(), out.peek().min());
    }

    public int size() { return in.size() + out.size(); }

    // Minimum of every window of size k, using the queue above.
    public static int[] slidingMin(int[] nums, int k) {
        int[] res = new int[nums.length - k + 1];
        TwoStackMinQueue q = new TwoStackMinQueue();
        for (int i = 0; i < nums.length; i++) {
            q.add(nums[i]);
            if (q.size() > k) q.remove();
            if (i >= k - 1) res[i - k + 1] = q.min();
        }
        return res;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert java.util.Arrays.equals(slidingMin(new int[]{1, 3, -1, -3, 5, 3, 6, 7}, 3),
                new int[]{-1, -3, -3, -3, 3, 3});
        assert java.util.Arrays.equals(slidingMin(new int[]{4, 2, 12, 3}, 1), new int[]{4, 2, 12, 3});
        assert java.util.Arrays.equals(slidingMin(new int[]{5, 4, 3, 2, 1}, 5), new int[]{1});
        // Compare with a plain rescan on pseudo-random data.
        java.util.Random rnd = new java.util.Random(7);
        for (int round = 0; round < 200; round++) {
            int n = 1 + rnd.nextInt(30), k = 1 + rnd.nextInt(n);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(41) - 20;
            int[] got = slidingMin(a, k);
            for (int s = 0; s + k <= n; s++) {
                int mn = a[s];
                for (int i = s + 1; i < s + k; i++) mn = Math.min(mn, a[i]);
                assert got[s] == mn;
            }
        }
        System.out.println("TwoStackMinQueue: OK");
    }
}
