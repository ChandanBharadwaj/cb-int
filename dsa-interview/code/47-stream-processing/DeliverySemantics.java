import java.util.*;

/**
 * A consume-process-produce loop with one crash, under three guarantees.
 * Each input record i produces output "out-i". After the crash the consumer restarts
 * from the last committed offset. A downstream reader then counts what it sees.
 *   AT_MOST_ONCE   commit the offset, then produce          -> a crash in between loses a record
 *   AT_LEAST_ONCE  produce, then commit the offset          -> a crash in between duplicates one
 *   EXACTLY_ONCE   produce and commit the offset in ONE transaction; the reader uses read_committed
 * "ackLost" makes the broker store a write but lose the acknowledgement, so the producer retries:
 * without an idempotent producer (producer id + sequence number) that also writes a duplicate.
 */
public class DeliverySemantics {
    enum Mode { AT_MOST_ONCE, AT_LEAST_ONCE, EXACTLY_ONCE }
    enum Crash { NONE, BEFORE_FIRST, BETWEEN, AFTER_BOTH }

    record Msg(String value, long txn, int pid, int seq) {}

    static final class Broker {
        final List<Msg> output = new ArrayList<>();
        final Set<Long> committedTxns = new HashSet<>(), abortedTxns = new HashSet<>();
        final Map<Integer, Integer> lastSeq = new HashMap<>();          // idempotence: per producer id
        int committedOffset = 0;
        void append(Msg m, boolean idempotent) {
            if (idempotent && lastSeq.getOrDefault(m.pid(), -1) >= m.seq()) return;   // retry of a stored batch
            lastSeq.put(m.pid(), m.seq());
            output.add(m);
        }
        List<String> read(boolean readCommitted) {
            List<String> out = new ArrayList<>();
            for (Msg m : output) {
                if (m.txn() >= 0 && abortedTxns.contains(m.txn())) continue;            // never visible
                if (readCommitted && m.txn() >= 0 && !committedTxns.contains(m.txn())) continue;
                out.add(m.value());
            }
            return out;
        }
    }

    static List<String> run(int n, Mode mode, int crashAt, Crash crash, boolean ackLost, boolean idempotent) {
        Broker b = new Broker();
        int pid = 1, seq = 0;
        long txn = 0;
        boolean crashed = false;
        int offset = b.committedOffset;
        while (offset < n) {
            boolean hit = !crashed && offset == crashAt;
            String value = "out-" + offset;
            long myTxn = mode == Mode.EXACTLY_ONCE ? ++txn : -1;
            if (hit && crash == Crash.BEFORE_FIRST) { crashed = true; offset = restart(b, mode, myTxn); pid++; seq = 0; continue; }
            Msg m = new Msg(value, myTxn, pid, seq++);
            for (int step = 0; step < 2; step++) {
                boolean commitNow = (mode == Mode.AT_MOST_ONCE) == (step == 0);   // at-most commits first
                if (commitNow) {
                    b.committedOffset = offset + 1;
                    if (mode == Mode.EXACTLY_ONCE) b.committedTxns.add(myTxn);       // offset + output, atomically
                } else {
                    b.append(m, idempotent);
                    if (hit && ackLost) b.append(m, idempotent);                    // the producer's retry
                }
                if (step == 0 && hit && crash == Crash.BETWEEN) break;
            }
            if (hit && crash != Crash.NONE) { crashed = true; offset = restart(b, mode, myTxn); pid++; seq = 0; continue; }
            offset++;
        }
        return b.read(mode == Mode.EXACTLY_ONCE);
    }
    /** The new instance aborts the old open transaction (Kafka fences it by transactional.id). */
    static int restart(Broker b, Mode mode, long openTxn) {
        if (mode == Mode.EXACTLY_ONCE && !b.committedTxns.contains(openTxn)) b.abortedTxns.add(openTxn);
        return b.committedOffset;
    }

    static int[] lossAndDup(List<String> seen, int n) {
        Map<String, Integer> c = new HashMap<>();
        for (String s : seen) c.merge(s, 1, Integer::sum);
        int lost = 0, dup = 0;
        for (int i = 0; i < n; i++) { int k = c.getOrDefault("out-" + i, 0); if (k == 0) lost++; else dup += k - 1; }
        return new int[]{lost, dup};
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int n = 6;
        for (int at = 0; at < n; at++) for (Crash c : Crash.values()) for (boolean ack : new boolean[]{false, true}) {
            int[] most = lossAndDup(run(n, Mode.AT_MOST_ONCE, at, c, ack, true), n);
            int[] least = lossAndDup(run(n, Mode.AT_LEAST_ONCE, at, c, ack, true), n);
            int[] exact = lossAndDup(run(n, Mode.EXACTLY_ONCE, at, c, ack, true), n);
            int[] noIdem = lossAndDup(run(n, Mode.EXACTLY_ONCE, at, c, ack, false), n);
            assert most[1] == 0 && most[0] == (c == Crash.BETWEEN ? 1 : 0) : "at-most-once: loses only if crash between";
            assert least[0] == 0 && least[1] == (c == Crash.BETWEEN ? 1 : 0) : "at-least-once: duplicates only if crash between";
            assert exact[0] == 0 && exact[1] == 0 : "exactly-once broken at " + at + " " + c + " ack " + ack;
            boolean retryDup = ack && c != Crash.BEFORE_FIRST && c != Crash.BETWEEN;   // retried write that gets committed
            assert noIdem[1] == (retryDup ? 1 : 0) : "without idempotence a retried write is duplicated";
        }
        // at-least-once plus a sink that drops ids it has stored: "effectively once" at the sink
        List<String> seen = run(n, Mode.AT_LEAST_ONCE, 2, Crash.BETWEEN, true, false);
        assert seen.size() == n + 2 : "one retry duplicate and one replay duplicate";
        assert new LinkedHashSet<>(seen).size() == n : "dedup by id leaves exactly n";
        System.out.println("DeliverySemantics: OK (every crash point: at-most loses, at-least duplicates, transactions do neither)");
    }
}
