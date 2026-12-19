import java.util.*;

/** Operational transformation for single-character insert and delete, with a randomised TP1 test. */
public class OtTransform {
    /** type 'i' = insert ch at pos, 'd' = delete the character at pos; site breaks ties. */
    record Op(char type, int pos, char ch, int site) {
        Op at(int p) { return new Op(type, p, ch, site); }
    }

    /** a rewritten to run after b, when a and b were both made on the same text. null = no-op. */
    static Op transform(Op a, Op b) {
        if (a == null) return null;
        if (b == null) return a;
        if (a.type() == 'i' && b.type() == 'i') {
            boolean bFirst = b.pos() < a.pos() || (b.pos() == a.pos() && b.site() < a.site());
            return bFirst ? a.at(a.pos() + 1) : a;
        }
        if (a.type() == 'i') return b.pos() < a.pos() ? a.at(a.pos() - 1) : a;  // b deletes
        if (b.type() == 'i') return b.pos() <= a.pos() ? a.at(a.pos() + 1) : a; // a deletes
        if (b.pos() < a.pos()) return a.at(a.pos() - 1);                          // both delete
        return b.pos() == a.pos() ? null : a;
    }

    static String apply(String s, Op op) {
        if (op == null) return s;
        if (op.type() == 'i') return s.substring(0, op.pos()) + op.ch() + s.substring(op.pos());
        return s.substring(0, op.pos()) + s.substring(op.pos() + 1);
    }

    /** Transform two sequences made on the same text: returns { A after B, B after A }. */
    static List<List<Op>> transformSeq(List<Op> as, List<Op> bs) {
        List<Op> a = new ArrayList<>(as), outB = new ArrayList<>();
        for (Op b0 : bs) {
            Op b = b0;
            for (int i = 0; i < a.size(); i++) {
                Op ai = a.get(i);
                if (ai == null || b == null) continue;
                a.set(i, transform(ai, b));
                b = transform(b, ai);
            }
            outB.add(b);
        }
        return List.of(a, outB);
    }

    static String applyAll(String s, List<Op> ops) { for (Op o : ops) s = apply(s, o); return s; }

    static Op randomOp(Random r, String s, int site) {
        if (s.isEmpty() || r.nextBoolean()) return new Op('i', r.nextInt(s.length() + 1), (char) ('a' + site), site);
        return new Op('d', r.nextInt(s.length()), ' ', site);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // the tie-break: both insert at index 2, the lower site id goes first on both machines
        Op a = new Op('i', 2, 'X', 1), b = new Op('i', 2, 'Y', 2);
        assert apply(apply("abcd", a), transform(b, a)).equals("abXYcd");
        assert apply(apply("abcd", b), transform(a, b)).equals("abXYcd");
        // both delete the same character: the second delete becomes a no-op
        assert transform(new Op('d', 1, ' ', 1), new Op('d', 1, ' ', 2)) == null;

        // TP1 on 100,000 random pairs
        Random r = new Random(51);
        for (int t = 0; t < 100_000; t++) {
            String s = "abcdefgh".substring(0, r.nextInt(9));
            Op x = randomOp(r, s, 1), y = randomOp(r, s, 2);
            String left = apply(apply(s, x), transform(y, x));
            String right = apply(apply(s, y), transform(x, y));
            assert left.equals(right) : s + " " + x + " " + y;
        }

        // sequences: each side makes up to 5 edits offline, then they exchange transformed sequences
        for (int t = 0; t < 20_000; t++) {
            String s = "abcdef".substring(0, r.nextInt(7)), sa = s, sb = s;
            List<Op> as = new ArrayList<>(), bs = new ArrayList<>();
            for (int i = r.nextInt(6); i > 0; i--) { Op o = randomOp(r, sa, 1); as.add(o); sa = apply(sa, o); }
            for (int i = r.nextInt(6); i > 0; i--) { Op o = randomOp(r, sb, 2); bs.add(o); sb = apply(sb, o); }
            List<List<Op>> x = transformSeq(as, bs);
            assert applyAll(sa, x.get(1)).equals(applyAll(sb, x.get(0))) : "sequences diverged";
        }

        // TP2 does not hold for these functions: transforming c past a and b depends on the order
        Op p = new Op('i', 1, 'x', 1), q = new Op('d', 0, ' ', 2), c = new Op('i', 0, 'z', 3);
        String viaP = apply(apply(apply("a", p), transform(q, p)), transform(transform(c, p), transform(q, p)));
        String viaQ = apply(apply(apply("a", q), transform(p, q)), transform(transform(c, q), transform(p, q)));
        assert viaP.equals("zx") && viaQ.equals("xz") : viaP + " " + viaQ;
        System.out.println("OtTransform: TP1 holds on 100,000 pairs and 20,000 sequences; TP2 counterexample: " + viaP + " vs " + viaQ);
    }
}
