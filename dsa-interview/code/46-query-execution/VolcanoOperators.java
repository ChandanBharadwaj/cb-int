import java.util.*;
import java.util.function.Predicate;

/**
 * The iterator ("Volcano") model: every plan node has open / next / close,
 * and a parent pulls one row at a time from its child. next() returns null at the end.
 * Scan, Filter and Limit pipeline (a row flows straight through);
 * Sort is blocking (it must read its whole input before returning the first row).
 */
public class VolcanoOperators {
    interface Operator { void open(); int[] next(); void close(); }

    /** Reads a table front to back. Counts how many rows were pulled out of it. */
    static final class SeqScan implements Operator {
        private final List<int[]> table; private int pos; int pulled;
        SeqScan(List<int[]> table) { this.table = table; }
        public void open() { pos = 0; pulled = 0; }
        public int[] next() { if (pos == table.size()) return null; pulled++; return table.get(pos++); }
        public void close() { }
    }

    /** Pulls from the child until a row passes the predicate. */
    static final class Filter implements Operator {
        private final Operator child; private final Predicate<int[]> pred;
        Filter(Operator child, Predicate<int[]> pred) { this.child = child; this.pred = pred; }
        public void open() { child.open(); }
        public int[] next() {
            for (int[] r = child.next(); r != null; r = child.next()) if (pred.test(r)) return r;
            return null;
        }
        public void close() { child.close(); }
    }

    /** Stops asking its child once it has returned n rows. */
    static final class Limit implements Operator {
        private final Operator child; private final int n; private int done;
        Limit(Operator child, int n) { this.child = child; this.n = n; }
        public void open() { child.open(); done = 0; }
        public int[] next() {
            if (done == n) return null;               // never touches the child again
            int[] r = child.next();
            if (r != null) done++;
            return r;
        }
        public void close() { child.close(); }
    }

    /** Blocking: open() drains the child completely, sorts, then next() hands rows out. */
    static final class Sort implements Operator {
        private final Operator child; private final Comparator<int[]> cmp;
        private List<int[]> buf; private int pos;
        Sort(Operator child, Comparator<int[]> cmp) { this.child = child; this.cmp = cmp; }
        public void open() {
            child.open(); buf = new ArrayList<>();
            for (int[] r = child.next(); r != null; r = child.next()) buf.add(r);
            buf.sort(cmp); pos = 0;
        }
        public int[] next() { return pos < buf.size() ? buf.get(pos++) : null; }
        public void close() { child.close(); buf = null; }
    }

    static List<int[]> run(Operator root) {
        List<int[]> out = new ArrayList<>();
        root.open();
        for (int[] r = root.next(); r != null; r = root.next()) out.add(r);
        root.close();
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(46);
        List<int[]> users = new ArrayList<>();                 // row = {id, age}
        for (int id = 0; id < 10_000; id++) users.add(new int[]{id, 18 + rnd.nextInt(60)});

        // SELECT * FROM users WHERE age > 30 LIMIT 3  -> pipelined: stops early
        SeqScan scan1 = new SeqScan(users);
        List<int[]> got1 = run(new Limit(new Filter(scan1, r -> r[1] > 30), 3));
        List<int[]> want1 = users.stream().filter(r -> r[1] > 30).limit(3).toList();
        assert got1.size() == 3;
        for (int i = 0; i < 3; i++) assert Arrays.equals(got1.get(i), want1.get(i));
        assert scan1.pulled < 20 : "a pipelined LIMIT should read only a few rows, read " + scan1.pulled;

        // SELECT * FROM users WHERE age > 30 ORDER BY age, id LIMIT 3  -> Sort blocks: reads everything
        Comparator<int[]> byAge = Comparator.<int[]>comparingInt(r -> r[1]).thenComparingInt(r -> r[0]);
        SeqScan scan2 = new SeqScan(users);
        List<int[]> got2 = run(new Limit(new Sort(new Filter(scan2, r -> r[1] > 30), byAge), 3));
        List<int[]> want2 = users.stream().filter(r -> r[1] > 30).sorted(byAge).limit(3).toList();
        for (int i = 0; i < 3; i++) assert Arrays.equals(got2.get(i), want2.get(i));
        assert scan2.pulled == users.size() : "Sort must drain its input before the first row";

        System.out.printf("VolcanoOperators: OK (LIMIT over filter read %d rows, LIMIT over sort read %d)%n",
                scan1.pulled, scan2.pulled);
    }
}
