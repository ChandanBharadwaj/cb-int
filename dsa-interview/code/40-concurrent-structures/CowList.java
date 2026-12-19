import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.concurrent.CountDownLatch;

/**
 * A minimal copy-on-write list, the idea behind CopyOnWriteArrayList. Readers read a
 * volatile array reference and never lock. Every write copies the whole array under a lock,
 * changes the copy, and publishes it with one volatile write. An iterator keeps the array it
 * started with, so it never sees a change and never throws ConcurrentModificationException.
 */
public class CowList<T> implements Iterable<T> {
    private volatile Object[] array = new Object[0];
    private final Object writeLock = new Object();

    public void add(T value) {
        synchronized (writeLock) {                    // writers queue up; readers never wait
            Object[] old = array;
            Object[] copy = java.util.Arrays.copyOf(old, old.length + 1);   // O(n) per write
            copy[old.length] = value;
            array = copy;                             // publish: readers now see the new array
        }
    }

    public boolean remove(T value) {
        synchronized (writeLock) {
            Object[] old = array;
            for (int i = 0; i < old.length; i++) {
                if (java.util.Objects.equals(old[i], value)) {
                    Object[] copy = new Object[old.length - 1];
                    System.arraycopy(old, 0, copy, 0, i);
                    System.arraycopy(old, i + 1, copy, i, old.length - i - 1);
                    array = copy;
                    return true;
                }
            }
            return false;
        }
    }

    @SuppressWarnings("unchecked")
    public T get(int i) { return (T) array[i]; }
    public int size() { return array.length; }

    @Override
    public Iterator<T> iterator() {
        Object[] snapshot = array;                    // one volatile read, then a private view
        return new Iterator<>() {
            int i = 0;
            public boolean hasNext() { return i < snapshot.length; }
            @SuppressWarnings("unchecked")
            public T next() { if (i >= snapshot.length) throw new NoSuchElementException(); return (T) snapshot[i++]; }
        };
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // ArrayList fails fast when you change it during a for-each.
        List<String> plain = new ArrayList<>(List.of("a", "b", "c"));
        try { for (String s : plain) if (s.equals("a")) plain.add("d"); assert false; }
        catch (ConcurrentModificationException expected) { }

        // The copy-on-write list keeps iterating over the snapshot.
        CowList<String> cow = new CowList<>();
        cow.add("a"); cow.add("b"); cow.add("c");
        int visited = 0;
        for (String s : cow) { visited++; if (s.equals("a")) { cow.add("d"); cow.remove("b"); } }
        assert visited == 3 : "the loop sees the three items it started with, including b";
        assert cow.size() == 3 && cow.get(0).equals("a") && cow.get(1).equals("c") && cow.get(2).equals("d");

        // Threads: a writer adds 0..9999 while readers iterate. Each snapshot is a prefix 0..k-1.
        CowList<Integer> listeners = new CowList<>();
        int n = 10_000;
        CountDownLatch go = new CountDownLatch(1);
        boolean[] bad = new boolean[1];
        Thread writer = new Thread(() -> { try { go.await(); } catch (InterruptedException e) { return; } for (int i = 0; i < n; i++) listeners.add(i); });
        List<Thread> readers = new ArrayList<>();
        for (int r = 0; r < 3; r++) readers.add(new Thread(() -> {
            try { go.await(); } catch (InterruptedException e) { return; }
            for (int round = 0; round < 200; round++) {
                int expect = 0;
                for (int v : listeners) { if (v != expect) bad[0] = true; expect++; }
            }
        }));
        writer.start(); readers.forEach(Thread::start); go.countDown();
        writer.join(); for (Thread t : readers) t.join();
        assert !bad[0] : "a reader saw a gap or a reordering";
        assert listeners.size() == n;
        System.out.println("CowList: all checks passed");
    }
}
