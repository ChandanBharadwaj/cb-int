import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * LeetCode 380 — Insert Delete GetRandom O(1). An ArrayList for random access plus a
 * HashMap from value to its index; delete swaps the last item into the hole.
 * Mirrors pages/43-randomized-algorithms.html#lc380.
 */
public class RandomizedSet {

    private final List<Integer> items = new ArrayList<>();
    private final Map<Integer, Integer> where = new HashMap<>();   // value -> index in items
    private final Random rnd;

    public RandomizedSet() { this(new Random()); }
    RandomizedSet(Random rnd) { this.rnd = rnd; }

    public boolean insert(int val) {
        if (where.containsKey(val)) return false;
        where.put(val, items.size());
        items.add(val);
        return true;
    }

    public boolean remove(int val) {
        Integer i = where.remove(val);
        if (i == null) return false;
        int last = items.remove(items.size() - 1);   // O(1): remove from the end
        if (i < items.size()) {                       // the hole is not the end: fill it with last
            items.set(i, last);
            where.put(last, i);
        }
        return true;
    }

    public int getRandom() { return items.get(rnd.nextInt(items.size())); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        RandomizedSet s = new RandomizedSet(new Random(1));
        assert s.insert(1) && !s.remove(2) && s.insert(2);
        int r = s.getRandom(); assert r == 1 || r == 2;
        assert s.remove(1) && !s.insert(2) && s.getRandom() == 2;
        for (int v = 0; v < 6; v++) s.insert(v);      // 2 already present
        assert s.remove(0) && s.remove(5) && s.remove(3);
        int[] count = new int[6];
        for (int t = 0; t < 30_000; t++) count[s.getRandom()]++;
        assert count[0] == 0 && count[3] == 0 && count[5] == 0;
        for (int v : new int[]{1, 2, 4}) assert Math.abs(count[v] - 10_000) < 500 : v + " " + count[v];
        System.out.println("RandomizedSet: OK");
    }
}
