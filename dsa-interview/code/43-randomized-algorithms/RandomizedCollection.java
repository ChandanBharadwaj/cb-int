import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * LeetCode 381 — Insert Delete GetRandom O(1), duplicates allowed. Each value maps to the set of
 * indexes that hold it, so removing one copy is still a swap with the last slot.
 * Mirrors pages/43-randomized-algorithms.html#lc381.
 */
public class RandomizedCollection {

    private final List<Integer> items = new ArrayList<>();
    private final Map<Integer, Set<Integer>> where = new HashMap<>();   // value -> its indexes
    private final Random rnd;

    public RandomizedCollection() { this(new Random()); }
    RandomizedCollection(Random rnd) { this.rnd = rnd; }

    public boolean insert(int val) {
        Set<Integer> idx = where.computeIfAbsent(val, v -> new LinkedHashSet<>());
        idx.add(items.size());
        items.add(val);
        return idx.size() == 1;                        // true if val was not present before
    }

    public boolean remove(int val) {
        Set<Integer> idx = where.get(val);
        if (idx == null || idx.isEmpty()) return false;
        int hole = idx.iterator().next();              // any copy will do
        idx.remove(hole);
        int lastPos = items.size() - 1, last = items.get(lastPos);
        if (hole != lastPos) {                         // move the last item into the hole
            items.set(hole, last);
            Set<Integer> li = where.get(last);
            li.remove(lastPos);
            li.add(hole);
        }
        items.remove(lastPos);
        if (idx.isEmpty()) where.remove(val);
        return true;
    }

    public int getRandom() { return items.get(rnd.nextInt(items.size())); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        RandomizedCollection c = new RandomizedCollection(new Random(2));
        assert c.insert(1) && !c.insert(1) && c.insert(2);
        int[] count = new int[3];
        for (int t = 0; t < 30_000; t++) count[c.getRandom()]++;
        assert Math.abs(count[1] - 20_000) < 600 && Math.abs(count[2] - 10_000) < 600;  // 1 has two copies
        assert c.remove(1) && c.remove(1) && !c.remove(1);
        assert c.getRandom() == 2;
        // random operations checked against a plain list
        Random r = new Random(9);
        RandomizedCollection d = new RandomizedCollection(new Random(4));
        List<Integer> model = new ArrayList<>();
        for (int t = 0; t < 5_000; t++) {
            int v = r.nextInt(5);
            if (r.nextBoolean()) {
                assert d.insert(v) == !model.contains(v) : "insert";
                model.add(v);
            } else {
                boolean had = model.contains(v);
                assert d.remove(v) == had : "remove";
                if (had) model.remove(Integer.valueOf(v));
            }
            assert d.items.size() == model.size();
            List<Integer> a = new ArrayList<>(d.items), b = new ArrayList<>(model);
            a.sort(null); b.sort(null);
            assert a.equals(b);
            for (Map.Entry<Integer, Set<Integer>> e : d.where.entrySet())
                for (int i : e.getValue()) assert d.items.get(i).equals(e.getKey());
        }
        System.out.println("RandomizedCollection: OK");
    }
}
