import java.util.*;
import java.util.regex.*;

/**
 * Two chunkers from page 53 (#chunking): fixed windows of `size` tokens with `overlap`, and a recursive splitter
 * that cuts at the strongest separator first (heading, blank line, line, sentence, word), merges small neighbours
 * back up to `size`, never merges across a heading and keeps a ``` code block whole when it fits.
 * Chunks are [start, end) character offsets into the original text, which is what a citation needs.
 * Tokens are counted with a toy rule (about 4 characters per token); use the model's tokenizer in production.
 */
public class Chunker {
    static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_]+|[^\\sA-Za-z0-9_]");

    /** Token spans: a word of n letters gives max(1, round(n / 4)) tokens; each punctuation mark is one. */
    static List<int[]> tokenSpans(String text, int from, int to) {
        List<int[]> out = new ArrayList<>();
        Matcher m = TOKEN.matcher(text).region(from, to);
        while (m.find()) {
            int a = m.start(), len = m.end() - a;
            if (!Character.isLetterOrDigit(text.charAt(a)) && text.charAt(a) != '_') { out.add(new int[]{a, a + 1}); continue; }
            int n = Math.max(1, Math.round(len / 4f));
            for (int i = 0; i < n; i++) out.add(new int[]{a + Math.round(i * len / (float) n), a + Math.round((i + 1) * len / (float) n)});
        }
        return out;
    }
    static int tokens(String text, int a, int b) { return tokenSpans(text, a, b).size(); }

    static List<int[]> fixed(String text, int size, int overlap) {
        List<int[]> toks = tokenSpans(text, 0, text.length()), out = new ArrayList<>();
        int step = Math.max(1, size - overlap);
        for (int i = 0; i < toks.size(); i += step) {
            int j = Math.min(toks.size(), i + size);
            out.add(new int[]{toks.get(i)[0], toks.get(j - 1)[1]});
            if (j >= toks.size()) break;
        }
        return out;
    }

    // separator, where to cut relative to it, and whether pieces split by it may be merged
    static final String[] SEP = {"\n# ", "\n## ", "\n\n", "\n", ". ", " "};
    static final int[] CUT = {1, 1, 0, 0, 1, 0};
    static final boolean[] MERGE = {false, false, true, true, true, true};

    static List<int[]> recursive(String text, int size) {
        List<int[]> fences = new ArrayList<>();
        Matcher f = Pattern.compile("```[\\s\\S]*?```").matcher(text);
        while (f.find()) fences.add(new int[]{f.start(), f.end()});
        return split(text, 0, text.length(), 0, size, fences);
    }

    static int[] trim(String t, int a, int b) {
        while (a < b && Character.isWhitespace(t.charAt(a))) a++;
        while (b > a && Character.isWhitespace(t.charAt(b - 1))) b--;
        return new int[]{a, b};
    }

    static List<int[]> split(String text, int a0, int b0, int lvl, int size, List<int[]> fences) {
        int[] r = trim(text, a0, b0); int a = r[0], b = r[1];
        if (b <= a) return List.of();
        if (tokens(text, a, b) <= size || lvl >= SEP.length) return List.of(new int[]{a, b});
        List<Integer> cuts = new ArrayList<>();
        for (int p = text.indexOf(SEP[lvl], a); p != -1 && p < b; p = text.indexOf(SEP[lvl], p + 1)) {
            final int q = p;
            boolean insideFence = fences.stream().anyMatch(x -> q > x[0] && q < x[1]);
            if (p > a && !(lvl <= 2 && insideFence)) cuts.add(p + CUT[lvl]);   // headings and blank lines never cut a code block
        }
        if (cuts.isEmpty()) return split(text, a, b, lvl + 1, size, fences);
        cuts.add(b);
        List<int[]> out = new ArrayList<>();
        int[] cur = null; int prev = a;
        for (int c : cuts) {
            int[] pc = trim(text, prev, c); prev = c;
            if (pc[1] <= pc[0]) continue;
            if (tokens(text, pc[0], pc[1]) > size) {
                if (cur != null) { out.add(cur); cur = null; }
                out.addAll(split(text, pc[0], pc[1], lvl + 1, size, fences));
            } else if (!MERGE[lvl]) out.add(pc);
            else if (cur != null && tokens(text, cur[0], pc[1]) <= size) cur = new int[]{cur[0], pc[1]};
            else { if (cur != null) out.add(cur); cur = pc; }
        }
        if (cur != null) out.add(cur);
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String doc = "# Pool runbook\n\n## Symptoms\nRequests fail with Connection is not available. Latency climbs everywhere.\n\n"
            + "## Diagnosis\nOpen the usage dashboard. Run this query.\n\n```sql\nSELECT pid, state, query\nFROM pg_stat_activity\nORDER BY xact_start;\n```\n\n"
            + "Look for idle in transaction sessions.\n\n## Fix\nMove remote calls out of transactions. Set statement_timeout per role. "
            + "Lower connectionTimeout so requests fail fast with a 503 instead of waiting thirty seconds for a connection.";

        // Fixed: every chunk has `size` tokens (the last may be shorter) and neighbours share exactly `overlap`.
        int size = 20, overlap = 5;
        List<int[]> fx = fixed(doc, size, overlap);
        List<int[]> toks = tokenSpans(doc, 0, doc.length());
        for (int i = 0; i < fx.size(); i++) {
            assert tokens(doc, fx.get(i)[0], fx.get(i)[1]) <= size;
            if (i > 0) assert tokens(doc, fx.get(i)[0], fx.get(i - 1)[1]) == overlap : "overlap at chunk " + i;
        }
        assert fx.get(0)[0] == toks.get(0)[0] && fx.get(fx.size() - 1)[1] == toks.get(toks.size() - 1)[1] : "covers the whole text";

        // Recursive: within the size, no chunk crosses a heading, the code block stays whole, nothing is lost.
        List<int[]> rc = recursive(doc, 30);
        StringBuilder joined = new StringBuilder();
        for (int[] c : rc) {
            String s = doc.substring(c[0], c[1]);
            assert tokens(doc, c[0], c[1]) <= 30 : "too big: " + s;
            assert !s.substring(1).contains("\n#") : "crosses a heading: " + s;
            joined.append(s);
        }
        int fence = doc.indexOf("```");
        assert rc.stream().anyMatch(c -> c[0] <= fence && c[1] >= doc.indexOf("```", fence + 3) + 3) : "code block split";
        assert joined.toString().replaceAll("\\s", "").equals(doc.replaceAll("\\s", "")) : "every character kept, in order";
        // A section that fits is exactly one chunk, starting at its heading.
        assert rc.stream().anyMatch(c -> doc.substring(c[0], c[1]).startsWith("## Symptoms") && doc.substring(c[0], c[1]).endsWith("everywhere."));

        // Fixed chunks cut mid-sentence; recursive ones end at sentence or block ends.
        long fixedCuts = fx.stream().filter(c -> c[1] < doc.length() && !".;`".contains(doc.substring(c[1] - 1, c[1]))).count();
        long recCuts = rc.stream().filter(c -> !".;`".contains(doc.substring(c[1] - 1, c[1])) && !doc.substring(c[0], c[1]).startsWith("#")).count();
        assert fixedCuts > recCuts : fixedCuts + " vs " + recCuts;
        System.out.printf("Chunker: OK (fixed: %d chunks, %d end mid-sentence; recursive: %d chunks, %d)%n", fx.size(), fixedCuts, rc.size(), recCuts);
    }
}
