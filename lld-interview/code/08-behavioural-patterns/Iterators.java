import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.IntFunction;

/* Page 08 · Behavioural patterns: iterator.
   An order-history API returns results one page at a time. Callers want "the next order"
   and should not know about pages.
   Before        every caller writes the page loop itself (page number, empty check).
   Iterator      OrderHistory implements Iterable; its iterator fetches a page only when
                 the previous one is used up, so stopping early fetches fewer pages.
   External      the caller pulls: hasNext() / next(), or for-each.
   Internal      the collection pushes each item into your function: forEach(...).
   Fail-fast     ArrayList's iterator throws ConcurrentModificationException when the list
                 is changed behind its back; iterator.remove() and removeIf are the safe ways.
   main() asserts each claim the page makes, including the fail-fast test. */
public class Iterators {

    /* a fake remote API: page p holds ids p*3 .. p*3+2, up to `total` ids */
    static final class OrdersApi {
        final int total; int calls = 0;
        OrdersApi(int total) { this.total = total; }
        List<Integer> page(int p) {
            calls++;
            List<Integer> out = new ArrayList<>();
            for (int id = p * 3; id < Math.min(total, p * 3 + 3); id++) out.add(id);
            return out;
        }
    }

    /* ---------------- before: the caller knows about pages ---------------- */
    static int countBefore(OrdersApi api) {
        int n = 0;
        for (int p = 0; ; p++) {
            List<Integer> page = api.page(p);
            if (page.isEmpty()) break;
            n += page.size();
        }
        return n;
    }

    /* ---------------- iterator: pages hidden behind next() ---------------- */
    static final class OrderHistory implements Iterable<Integer> {
        private final IntFunction<List<Integer>> fetch;
        OrderHistory(IntFunction<List<Integer>> fetch) { this.fetch = fetch; }

        @Override
        public Iterator<Integer> iterator() {               // a fresh cursor each time
            return new Iterator<>() {
                private int pageNo = 0, i = 0;
                private List<Integer> page = null;
                private boolean done = false;

                public boolean hasNext() {
                    if (done) return false;
                    if (page == null || i == page.size()) {     // need the next page
                        page = fetch.apply(pageNo++);
                        i = 0;
                        if (page.isEmpty()) done = true;
                    }
                    return !done;
                }
                public Integer next() {
                    if (!hasNext()) throw new NoSuchElementException();
                    return page.get(i++);
                }
            };
        }
    }

    static boolean throwsCme(Runnable r) {
        try { r.run(); return false; } catch (ConcurrentModificationException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before
        OrdersApi a0 = new OrdersApi(7);
        assert countBefore(a0) == 7 && a0.calls == 4;            // 3 + 3 + 1, then an empty page

        // iterator: for-each works, and pages are fetched lazily
        OrdersApi a1 = new OrdersApi(7);
        OrderHistory history = new OrderHistory(a1::page);
        List<Integer> all = new ArrayList<>();
        for (int id : history) all.add(id);
        assert all.equals(List.of(0, 1, 2, 3, 4, 5, 6)) && a1.calls == 4;

        OrdersApi a2 = new OrdersApi(100);
        Iterator<Integer> it = new OrderHistory(a2::page).iterator();
        int firstFour = 0;
        for (int k = 0; k < 4; k++) firstFour += it.next();      // external: the caller pulls
        assert firstFour == 0 + 1 + 2 + 3 && a2.calls == 2;      // 2 page calls, not 35

        // internal iteration: the collection drives, you hand it a function
        List<Integer> seen = new ArrayList<>();
        new OrderHistory(new OrdersApi(5)::page).forEach(seen::add);   // Iterable.forEach
        assert seen.equals(List.of(0, 1, 2, 3, 4));

        // fail-fast: changing the list during a for-each
        List<String> cart = new ArrayList<>(List.of("tea", "mug", "pot", "lid"));
        assert throwsCme(() -> { for (String s : cart) if (s.equals("mug")) cart.remove(s); });

        // the safe ways
        List<String> c2 = new ArrayList<>(List.of("tea", "mug", "pot", "lid"));
        for (Iterator<String> i2 = c2.iterator(); i2.hasNext(); ) if (i2.next().equals("mug")) i2.remove();
        assert c2.equals(List.of("tea", "pot", "lid"));
        List<String> c3 = new ArrayList<>(List.of("tea", "mug", "pot", "lid"));
        c3.removeIf(s -> s.equals("mug"));
        assert c3.equals(List.of("tea", "pot", "lid"));

        // fail-fast is best effort: removing the second-to-last item ends the loop early, no exception
        List<String> c4 = new ArrayList<>(List.of("tea", "mug", "pot", "lid"));
        List<String> visited = new ArrayList<>();
        assert !throwsCme(() -> { for (String s : c4) { visited.add(s); if (s.equals("pot")) c4.remove(s); } });
        assert visited.equals(List.of("tea", "mug", "pot"));     // "lid" was never visited

        // a copy-on-write list iterates over a snapshot and never throws
        List<String> c5 = new CopyOnWriteArrayList<>(List.of("tea", "mug", "pot"));
        List<String> v5 = new ArrayList<>();
        for (String s : c5) { v5.add(s); if (s.equals("tea")) c5.add("lid"); }
        assert v5.equals(List.of("tea", "mug", "pot")) && c5.size() == 4;

        System.out.println("pages fetched lazily: 4 items read, 2 page calls instead of 35");
        System.out.println("for-each + list.remove -> ConcurrentModificationException");
        System.out.println("iterator.remove() and removeIf are safe");
        System.out.println("removing the second-to-last item: no exception, last item skipped");
        System.out.println("Iterators: OK");
    }
}
