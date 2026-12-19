import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A time limit for java.util.regex. The matcher reads the input only through
 * CharSequence.charAt, so a wrapper that checks the clock there can stop a
 * runaway match from inside. Cap the input length first: that is cheaper still.
 */
public class RegexTimeout {

    public static class TimeoutException extends RuntimeException {
        public TimeoutException(String msg) { super(msg); }
    }

    /** Wraps the text; throws once the deadline has passed. Checks the clock every 4,096 reads. */
    static final class Deadline implements CharSequence {
        private final CharSequence inner;
        private final long deadlineNanos;
        private int reads;

        Deadline(CharSequence inner, long deadlineNanos) { this.inner = inner; this.deadlineNanos = deadlineNanos; }

        @Override public char charAt(int i) {
            if ((++reads & 4095) == 0 && System.nanoTime() > deadlineNanos)
                throw new TimeoutException("regex took longer than its budget");
            return inner.charAt(i);
        }
        @Override public int length() { return inner.length(); }
        @Override public CharSequence subSequence(int s, int e) { return new Deadline(inner.subSequence(s, e), deadlineNanos); }
        @Override public String toString() { return inner.toString(); }
    }

    /** find() with a length cap and a time budget. Compile the Pattern once and reuse it. */
    public static boolean find(Pattern p, String text, int maxLength, long budgetMillis) {
        if (text.length() > maxLength) throw new IllegalArgumentException("input longer than " + maxLength);
        long deadline = System.nanoTime() + budgetMillis * 1_000_000L;
        Matcher m = p.matcher(new Deadline(text, deadline));
        return m.find();
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Pattern email = Pattern.compile("[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}");
        assert find(email, "write to ops@example.com today", 1000, 50);
        assert !find(email, "no address here", 1000, 50);

        // (.*a){12} tries every way to choose which a ends each of the 12 repeats before it gives up.
        Pattern evil = Pattern.compile("(.*a){12}");
        String attack = "a".repeat(40) + "!";
        long t0 = System.nanoTime();
        boolean stopped = false;
        try { evil.matcher(new Deadline(attack, System.nanoTime() + 100_000_000L)).matches(); }
        catch (TimeoutException e) { stopped = true; }
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assert stopped : "the runaway match must be stopped";
        assert ms < 2_000 : "stopped close to its 100 ms budget, took " + ms + " ms";

        try { find(email, "x".repeat(5000), 1000, 50); assert false; }
        catch (IllegalArgumentException e) { /* too long: refused before any matching */ }

        System.out.println("RegexTimeout: OK ((.*a){12} on 41 characters stopped after " + ms + " ms)");
    }
}
