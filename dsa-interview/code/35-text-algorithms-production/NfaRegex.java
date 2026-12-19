import java.util.ArrayList;
import java.util.List;

/**
 * A small regex engine that cannot blow up. Supports literals, '.', '|', '()', '*', '+', '?'.
 * The pattern is compiled to a list of instructions (a Thompson NFA). Matching keeps the
 * SET of instructions that could be current, and advances the whole set one character
 * at a time. Work is at most (instructions x text length), whatever the pattern.
 */
public class NfaRegex {
    private static final int CHAR = 0, ANY = 1, SPLIT = 2, JMP = 3, MATCH = 4;
    private final List<int[]> prog = new ArrayList<>();       // each instruction: {op, x, y}
    private final String re;
    private int pos;
    public long steps;                                        // instructions visited by the last matches()

    public NfaRegex(String pattern) {
        re = pattern;
        alternation();
        if (pos != re.length()) throw new IllegalArgumentException("unexpected '" + re.charAt(pos) + "' at " + pos);
        emit(MATCH, 0, 0);
    }

    private int emit(int op, int x, int y) { prog.add(new int[] {op, x, y}); return prog.size() - 1; }

    // alternation := concat ('|' concat)*
    private void alternation() {
        int start = prog.size();
        concat();
        while (pos < re.length() && re.charAt(pos) == '|') {
            pos++;
            prog.add(start, new int[] {SPLIT, 0, 0});          // try the left side, or jump to the right side
            shift(start + 1, prog.size(), start);
            int jmp = emit(JMP, 0, 0);                         // the left side, once done, skips the right side
            prog.get(start)[1] = start + 1;
            prog.get(start)[2] = prog.size();
            concat();
            prog.get(jmp)[1] = prog.size();
        }
    }

    private void concat() {
        while (pos < re.length() && re.charAt(pos) != '|' && re.charAt(pos) != ')') repeat();
    }

    // repeat := atom ('*' | '+' | '?')*
    private void repeat() {
        int start = prog.size();
        atom();
        while (pos < re.length() && "*+?".indexOf(re.charAt(pos)) >= 0) {
            char q = re.charAt(pos++);
            if (q == '+') {                                    // body, then: go round again or leave
                emit(SPLIT, start, prog.size() + 1);
            } else {
                prog.add(start, new int[] {SPLIT, 0, 0});      // enter the body or skip it
                shift(start + 1, prog.size(), start);
                prog.get(start)[1] = start + 1;
                if (q == '*') emit(JMP, start, 0);             // after the body, come back to the choice
                prog.get(start)[2] = prog.size();
            }
        }
    }

    private void atom() {
        if (pos >= re.length()) throw new IllegalArgumentException("pattern ends early");
        char c = re.charAt(pos++);
        if (c == '(') {
            alternation();
            if (pos >= re.length() || re.charAt(pos++) != ')') throw new IllegalArgumentException("missing )");
        } else if (c == '.') emit(ANY, 0, 0);
        else if ("*+?)|".indexOf(c) >= 0) throw new IllegalArgumentException("unexpected '" + c + "'");
        else emit(CHAR, c, 0);
    }

    /** One instruction was inserted at `at`: every jump target at or after it moves up by one. */
    private void shift(int from, int to, int at) {
        for (int i = from; i < to; i++) {
            int[] in = prog.get(i);
            if (in[0] == SPLIT) { if (in[1] >= at) in[1]++; if (in[2] >= at) in[2]++; }
            if (in[0] == JMP && in[1] >= at) in[1]++;
        }
    }

    /** True when the WHOLE text matches the pattern. */
    public boolean matches(String text) {
        steps = 0;
        int n = prog.size();
        boolean[] cur = new boolean[n], nxt = new boolean[n];
        add(cur, 0);
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            boolean any = false;
            for (int pc = 0; pc < n; pc++) {
                if (!cur[pc]) continue;
                int[] in = prog.get(pc);
                if (in[0] == ANY || (in[0] == CHAR && in[1] == c)) { add(nxt, pc + 1); any = true; }
            }
            if (!any) return false;                            // the set is empty: no way to continue
            boolean[] t = cur; cur = nxt; nxt = t;
            java.util.Arrays.fill(nxt, false);
        }
        for (int pc = 0; pc < n; pc++) if (cur[pc] && prog.get(pc)[0] == MATCH) return true;
        return false;
    }

    /** Put pc in the set, following SPLIT and JMP at once. The `set[pc]` test is what bounds the work. */
    private void add(boolean[] set, int pc) {
        if (set[pc]) return;
        set[pc] = true; steps++;
        int[] in = prog.get(pc);
        if (in[0] == JMP) add(set, in[1]);
        else if (in[0] == SPLIT) { add(set, in[1]); add(set, in[2]); }
    }

    public int size() { return prog.size(); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert new NfaRegex("abc").matches("abc") && !new NfaRegex("abc").matches("abcd");
        assert new NfaRegex("a*").matches("") && new NfaRegex("a*").matches("aaaa");
        assert new NfaRegex("(ab|cd)+e?").matches("abcdab") && !new NfaRegex("(ab|cd)+e?").matches("abc");
        assert new NfaRegex("h.llo").matches("hello") && !new NfaRegex("h.llo").matches("hllo");
        assert new NfaRegex("(a*)*").matches("aaa") && new NfaRegex("(a|)*b").matches("aab");

        // Same answers as java.util.regex on random patterns and texts.
        String[] pats = {"(a+)+b", "(a|aa)+", "a*b*a", "(ab)*a?", "(a|b)*abb", "a?a?a?aaa", "(a*)*b", ".*a.b", "(a|b|ab)+", "a(b|)c"};
        java.util.Random rnd = new java.util.Random(35);
        for (String p : pats) {
            NfaRegex mine = new NfaRegex(p);
            java.util.regex.Pattern theirs = java.util.regex.Pattern.compile(p);
            for (int t = 0; t < 400; t++) {
                StringBuilder sb = new StringBuilder();
                for (int i = rnd.nextInt(9); i > 0; i--) sb.append((char) ('a' + rnd.nextInt(2)));
                String text = sb.toString();
                assert mine.matches(text) == theirs.matcher(text).matches() : p + " on \"" + text + "\"";
            }
        }

        // The pattern that ruins a backtracking engine: 50,000 a's and no b.
        NfaRegex evil = new NfaRegex("(a+)+b");
        String text = "a".repeat(50_000);
        assert !evil.matches(text);
        assert evil.steps <= (long) evil.size() * (text.length() + 1) : "work is bounded by states x length";
        System.out.println("NfaRegex: OK ((a+)+b on 50,000 a's took " + evil.steps + " steps with " + evil.size() + " instructions)");
    }
}
