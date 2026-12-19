import java.util.*;

/** A cursor stored as "before character id X" survives remote edits; a plain index does not. */
public class RelativeCursor {
    static final class Ch { final String id; final char c; boolean deleted; Ch(String id, char c) { this.id = id; this.c = c; } }
    final List<Ch> list = new ArrayList<>();   // characters in order, tombstones kept
    int next = 0;

    RelativeCursor(String text) { for (char c : text.toCharArray()) list.add(new Ch("S" + (++next), c)); }

    /** index in list of the visible character number pos (list.size() for the end). */
    int slot(int pos) {
        int seen = 0;
        for (int i = 0; i < list.size(); i++) if (!list.get(i).deleted && seen++ == pos) return i;
        return list.size();
    }
    void insert(int pos, String s) { int at = slot(pos); for (char c : s.toCharArray()) list.add(at++, new Ch("R" + (++next), c)); }
    void delete(int pos, int len) { for (int k = 0; k < len; k++) list.get(slot(pos)).deleted = true; }
    String text() { StringBuilder sb = new StringBuilder(); for (Ch ch : list) if (!ch.deleted) sb.append(ch.c); return sb.toString(); }

    /** A relative position: the id of the character right after the cursor, or null for the end. */
    String toRelative(int index) { int i = slot(index); return i == list.size() ? null : list.get(i).id; }

    /** Back to an index: count visible characters before the anchor; a deleted anchor still marks its spot. */
    int toIndex(String anchor) {
        if (anchor == null) return (int) list.stream().filter(ch -> !ch.deleted).count();
        int n = 0;
        for (Ch ch : list) { if (ch.id.equals(anchor)) return n; if (!ch.deleted) n++; }
        throw new IllegalArgumentException("unknown id " + anchor);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        RelativeCursor doc = new RelativeCursor("The quick brown fox");
        int index = 16;                                   // before 'f'
        String rel = doc.toRelative(index);
        assert rel.equals("S17");

        doc.insert(4, "big ");                            // a remote insert before the cursor
        assert doc.text().equals("The big quick brown fox");
        assert doc.text().charAt(index) == 'o';           // the plain index now points into "brown"
        assert doc.toIndex(rel) == 20 && doc.text().charAt(doc.toIndex(rel)) == 'f';

        doc.insert(23, "!");                              // after the cursor: nothing moves
        assert doc.toIndex(rel) == 20;

        doc.delete(14, 7);                                // deletes "brown f", including the anchor
        assert doc.text().equals("The big quick ox!") : doc.text();
        assert doc.toIndex(rel) == 14;                    // the tombstone keeps its place: cursor sits before "ox"

        String end = doc.toRelative(doc.text().length()); // a cursor at the end stays at the end
        doc.insert(doc.text().length(), "?");
        assert end == null && doc.toIndex(end) == doc.text().length();
        System.out.println("RelativeCursor: all cases pass, final text \"" + doc.text() + "\"");
    }
}
