import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Hashed timing wheel: timers in a ring of slots, one clock hand.
 * Start and cancel are O(1). One tick costs time proportional to the timers in ONE slot.
 * Single-threaded: one thread owns the wheel and calls advance() once per tick.
 */
public class HashedTimingWheel {
    public static final class Timeout {
        final Runnable task;
        long rounds;            // full turns of the wheel still to wait
        Timeout prev, next;     // neighbours in the slot's doubly linked list
        Timeout(Runnable task) { this.task = task; }
        public boolean isPending() { return prev != null; }
    }

    private final Timeout[] slots;   // each slot is a circular list around a dummy head node
    private final int mask;          // slots.length - 1, for "tick mod length" with one AND
    private long tick;               // how many ticks have passed = where the hand is
    private int size;

    public HashedTimingWheel(int slotCount) {
        if (Integer.bitCount(slotCount) != 1) throw new IllegalArgumentException("slot count must be a power of two");
        slots = new Timeout[slotCount];
        for (int i = 0; i < slotCount; i++) { Timeout h = new Timeout(null); h.prev = h.next = h; slots[i] = h; }
        mask = slotCount - 1;
    }

    /** Run `task` after `delayTicks` ticks (at least 1). O(1). */
    public Timeout schedule(Runnable task, long delayTicks) {
        long delay = Math.max(1, delayTicks);
        Timeout t = new Timeout(task);
        t.rounds = (delay - 1) / slots.length;                 // 0 if the hand reaches it within one turn
        Timeout head = slots[(int) ((tick + delay) & mask)];   // the slot the hand is on when it is due
        t.prev = head.prev; t.next = head;                     // append at the tail of the slot's list
        head.prev.next = t; head.prev = t;
        size++;
        return t;
    }

    /** Remove a pending timer. O(1): unlink it from its neighbours, no search. */
    public boolean cancel(Timeout t) {
        if (t.prev == null) return false;                      // already fired or cancelled
        t.prev.next = t.next; t.next.prev = t.prev;
        t.prev = t.next = null;
        size--;
        return true;
    }

    /** Move the hand one slot and run every timer in it that has no rounds left. */
    public int advance() {
        tick++;
        Timeout head = slots[(int) (tick & mask)];
        List<Timeout> due = new ArrayList<>();
        for (Timeout t = head.next; t != head; t = t.next) {
            if (t.rounds == 0) due.add(t); else t.rounds--;    // not yet: one turn fewer to wait
        }
        for (Timeout t : due) cancel(t);                       // unlink first, so a task may schedule safely
        for (Timeout t : due) t.task.run();
        return due.size();
    }

    public long tick() { return tick; }
    public int size() { return size; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        HashedTimingWheel wheel = new HashedTimingWheel(8);
        List<String> fired = new ArrayList<>();
        wheel.schedule(() -> fired.add("a@" + wheel.tick()), 3);
        wheel.schedule(() -> fired.add("b@" + wheel.tick()), 8);    // exactly one turn: same slot as the hand
        wheel.schedule(() -> fired.add("c@" + wheel.tick()), 11);   // same slot as a, one round later
        Timeout gone = wheel.schedule(() -> fired.add("never"), 5);
        assert wheel.cancel(gone) && !wheel.cancel(gone) && !gone.isPending();
        for (int i = 0; i < 12; i++) wheel.advance();
        assert fired.equals(List.of("a@3", "b@8", "c@11")) : fired;
        assert wheel.size() == 0;

        // A task may schedule a new timer into the slot being processed without it firing early.
        HashedTimingWheel w2 = new HashedTimingWheel(8);
        long[] refiredAt = {-1};
        w2.schedule(() -> w2.schedule(() -> refiredAt[0] = w2.tick(), 8), 4);
        w2.schedule(() -> { }, 4);
        for (int i = 0; i < 20; i++) w2.advance();
        assert refiredAt[0] == 12 : "rescheduled timer fired at " + refiredAt[0];

        // 20,000 random timers on 64 slots: each fires at exactly its deadline, cancelled ones never.
        HashedTimingWheel big = new HashedTimingWheel(64);
        Random rnd = new Random(32);
        int n = 20_000, cancelled = 0;
        long[] firedAt = new long[n], deadline = new long[n];
        List<Timeout> handles = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            if (i % 4 == 0) big.advance();                      // timers arrive while the hand moves
            int id = i; long delay = 1 + rnd.nextInt(1000);
            deadline[i] = big.tick() + delay; firedAt[i] = -1;
            handles.add(big.schedule(() -> firedAt[id] = big.tick(), delay));
        }
        for (int i = 0; i < n; i += 7) if (big.cancel(handles.get(i))) { cancelled++; deadline[i] = -1; }
        while (big.size() > 0) big.advance();
        for (int i = 0; i < n; i++) assert firedAt[i] == deadline[i] : "timer " + i + " fired at " + firedAt[i] + ", due " + deadline[i];

        System.out.println("HashedTimingWheel: OK (" + (n - cancelled) + " timers fired on their exact tick, " + cancelled + " cancelled in O(1))");
    }
}
