import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * LZ77: replace a repeated stretch of text by a pointer to its earlier copy.
 * Output is a list of tokens. A token is either one literal character, or a match
 * "go back `distance` characters and copy `length` characters".
 * The search here tries every window position (O(n * window)). Real compressors find
 * candidates through a hash table of 3- or 4-byte prefixes.
 */
public class Lz77 {
    static final int MIN_MATCH = 3;   // a shorter copy costs more than the literals it replaces

    /** distance == 0 means a literal. */
    record Token(int distance, int length, char literal) {
        static Token literal(char c) { return new Token(0, 1, c); }
        static Token match(int distance, int length) { return new Token(distance, length, '\0'); }
        boolean isMatch() { return distance > 0; }
        @Override public String toString() { return isMatch() ? "<" + distance + "," + length + ">" : String.valueOf(literal); }
    }

    static List<Token> compress(String s, int window, int maxLength) {
        List<Token> out = new ArrayList<>();
        int pos = 0;
        while (pos < s.length()) {
            int bestLen = 0, bestDist = 0;
            for (int start = Math.max(0, pos - window); start < pos; start++) {   // every place the copy could begin
                int len = 0;
                // start + len may run past pos: the copy is allowed to overlap what it is writing
                while (len < maxLength && pos + len < s.length() && s.charAt(start + len) == s.charAt(pos + len)) len++;
                if (len >= bestLen && len > 0) { bestLen = len; bestDist = pos - start; }   // >= prefers the nearest copy
            }
            if (bestLen >= MIN_MATCH) { out.add(Token.match(bestDist, bestLen)); pos += bestLen; }
            else { out.add(Token.literal(s.charAt(pos))); pos++; }
        }
        return out;
    }

    static String decompress(List<Token> tokens) {
        StringBuilder out = new StringBuilder();
        for (Token t : tokens) {
            if (!t.isMatch()) { out.append(t.literal()); continue; }
            int from = out.length() - t.distance();
            // One character at a time, so a copy can read characters it wrote a moment ago.
            for (int i = 0; i < t.length(); i++) out.append(out.charAt(from + i));
        }
        return out.toString();
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String text = "to be or not to be";
        List<Token> t = compress(text, 32, 258);
        assert t.toString().equals("[t, o,  , b, e,  , o, r,  , n, o, t,  , <13,5>]") : t;
        assert decompress(t).equals(text);

        // Overlapping copy: "go back 1, copy 9" writes the same character nine more times.
        List<Token> run = compress("aaaaaaaaaa", 32, 258);
        assert run.toString().equals("[a, <1,9>]") : run;
        assert decompress(run).equals("aaaaaaaaaa");
        assert compress("abababababab", 32, 258).toString().equals("[a, b, <2,10>]");

        // A window that is too small cannot see the earlier copy.
        assert compress(text, 8, 258).stream().noneMatch(Token::isMatch) : "13 characters back is outside a window of 8";
        assert compress("abcdefgh", 32, 258).size() == 8 : "no repeats, so only literals";
        assert compress("", 32, 258).isEmpty() && decompress(List.of()).isEmpty();

        // Round trip on random text over a small alphabet (many repeats) with several window sizes.
        Random rnd = new Random(36);
        for (int round = 0; round < 200; round++) {
            StringBuilder sb = new StringBuilder();
            int n = rnd.nextInt(300);
            for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(3)));
            int window = 1 + rnd.nextInt(64), maxLen = 3 + rnd.nextInt(30);
            List<Token> tokens = compress(sb.toString(), window, maxLen);
            for (Token k : tokens) assert !k.isMatch() || (k.distance() <= window && k.length() <= maxLen && k.length() >= MIN_MATCH);
            assert decompress(tokens).equals(sb.toString()) : "round trip failed for " + sb;
        }

        // Repetitive input shrinks to few tokens.
        String log = "GET /api/users 200\n".repeat(50);
        int tokens = compress(log, 4096, 258).size();
        assert tokens < 30 : "950 characters should need under 30 tokens, got " + tokens;
        System.out.println("Lz77: all checks passed. \"" + text + "\" -> " + t + "; 950-char log -> " + tokens + " tokens");
    }
}
