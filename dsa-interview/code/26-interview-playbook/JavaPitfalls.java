import java.util.*;

/** Each Java pitfall from the playbook, shown failing and then fixed. */
public class JavaPitfalls {

    // 1. Comparing boxed Integers with ==
    static boolean sameCountBuggy(Map<Character, Integer> a, Map<Character, Integer> b, char c) {
        return a.get(c) == b.get(c);                      // compares references
    }
    static boolean sameCountFixed(Map<Character, Integer> a, Map<Character, Integer> b, char c) {
        return Objects.equals(a.get(c), b.get(c));        // compares values, null-safe
    }

    // 2. Comparator written as a - b
    static final Comparator<Integer> BY_SUBTRACTION = (x, y) -> x - y;     // overflows
    static final Comparator<Integer> BY_COMPARE = Integer::compare;        // always correct

    // 3. The midpoint of a binary search
    static int midBuggy(int lo, int hi) { return (lo + hi) / 2; }
    static int midFixed(int lo, int hi) { return lo + (hi - lo) / 2; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Integer cache: valueOf(-128..127) returns shared objects (JLS 5.1.7).
        Integer small1 = 127, small2 = 127;
        assert small1 == small2 : "cached range: same object";
        Map<Character, Integer> a = new HashMap<>(), b = new HashMap<>();
        a.put('x', 1000); b.put('x', 1000);
        assert sameCountFixed(a, b, 'x');
        // The upper cache bound can be raised with -XX:AutoBoxCacheMax, so only check the bug on a default JVM.
        if (System.getProperty("java.lang.Integer.IntegerCache.high") == null)
            assert !sameCountBuggy(a, b, 'x') : "1000 is outside the cache: two objects";

        // 2. a - b overflows when the true difference leaves the int range.
        int big = 2_000_000_000, neg = -2_000_000_000;
        assert BY_SUBTRACTION.compare(big, neg) < 0 : "wraps around: claims big < neg";
        assert BY_COMPARE.compare(big, neg) > 0;
        List<Integer> xs = new ArrayList<>(List.of(big, neg, 0));
        xs.sort(BY_COMPARE);
        assert xs.equals(List.of(neg, 0, big));

        // 3. Overflow in (lo + hi) / 2, and other int traps.
        int lo = 1_500_000_000, hi = 2_000_000_000;
        assert midBuggy(lo, hi) < 0 : "lo + hi wrapped negative";
        assert midFixed(lo, hi) == 1_750_000_000;
        assert ((lo + hi) >>> 1) == 1_750_000_000 : "unsigned shift also works for non-negative lo, hi";
        assert Math.abs(Integer.MIN_VALUE) < 0 : "abs of MIN_VALUE is still negative";
        assert -7 / 2 == -3 && -7 % 2 == -1 && Math.floorMod(-7, 2) == 1 : "division truncates toward zero";
        long product = 100_000L * 100_000;              // make one operand long BEFORE multiplying
        assert product == 10_000_000_000L;
        assert 100_000 * 100_000 != 10_000_000_000L : "int * int overflows before widening";
        try { Math.addExact(Integer.MAX_VALUE, 1); assert false; } catch (ArithmeticException expected) { }

        // 4. Stack vs Deque: same push/pop, opposite iteration order.
        Stack<Integer> stack = new Stack<>();
        Deque<Integer> deque = new ArrayDeque<>();
        for (int i = 1; i <= 3; i++) { stack.push(i); deque.push(i); }
        assert stack.peek() == 3 && deque.peek() == 3;
        assert new ArrayList<>(stack).equals(List.of(1, 2, 3)) : "Stack iterates bottom to top";
        assert new ArrayList<>(deque).equals(List.of(3, 2, 1)) : "ArrayDeque iterates top to bottom";
        try { deque.push(null); assert false; } catch (NullPointerException expected) { }

        // 5. Mutable keys: the entry keeps the old hash and can no longer be found.
        Map<List<Integer>, String> m = new HashMap<>();
        List<Integer> key = new ArrayList<>(List.of(1, 2));
        m.put(key, "A");
        key.add(3);
        assert m.get(key) == null : "lookup uses the new hash";
        assert m.size() == 1 && m.containsValue("A") : "the entry is still inside, unreachable";
        Map<List<Integer>, String> safe = new HashMap<>();
        safe.put(List.of(1, 2), "A");                    // immutable key
        assert "A".equals(safe.get(List.of(1, 2)));

        // 6. Arrays hash by identity, so equal contents are different keys.
        Map<int[], String> arr = new HashMap<>();
        arr.put(new int[]{1, 2}, "A");
        assert arr.get(new int[]{1, 2}) == null;
        Map<String, String> fixed = new HashMap<>();
        fixed.put(Arrays.toString(new int[]{1, 2}), "A");
        assert "A".equals(fixed.get(Arrays.toString(new int[]{1, 2})));

        // 7. String == compares references.
        String s1 = "ab", s2 = new String("ab");
        assert s1 != s2 && s1.equals(s2);

        System.out.println("JavaPitfalls: OK");
    }
}
