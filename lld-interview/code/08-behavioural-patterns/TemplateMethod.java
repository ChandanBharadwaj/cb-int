import java.util.AbstractList;
import java.util.List;
import java.util.function.Function;

/* Page 08 · Behavioural patterns: template method.
   A sales report is exported as CSV or as a Markdown table. The steps are the same
   (header, one line per row, an optional footer); only how each step is written differs.
   Before        two exporters that copy the loop and drift apart (one forgets the total).
   Template      ReportExporter.export() is final and fixes the steps; subclasses fill in
                 header() and row(); footer() is a hook with a default.
   Strategy      the same job with composition: one Exporter that holds a Format object.
   JDK           AbstractList: write get() and size() and inherit contains, indexOf,
                 iterator, subList, equals and hashCode, all built on those two.
   main() asserts each claim the page makes. */
public class TemplateMethod {

    record Sale(String sku, int qty, long paise) {}

    static final List<Sale> SALES = List.of(new Sale("tea", 2, 50_000), new Sale("mug", 1, 40_000));

    /* ---------------- before: the loop copied into each exporter ---------------- */
    static String csvBefore(List<Sale> rows) {
        StringBuilder sb = new StringBuilder("sku,qty,paise\n");
        long total = 0;
        for (Sale s : rows) { sb.append(s.sku()).append(',').append(s.qty()).append(',').append(s.paise()).append('\n'); total += s.paise(); }
        return sb.append("total,,").append(total).append('\n').toString();
    }
    static String markdownBefore(List<Sale> rows) {
        StringBuilder sb = new StringBuilder("| sku | qty | paise |\n|---|---|---|\n");
        for (Sale s : rows) sb.append("| ").append(s.sku()).append(" | ").append(s.qty()).append(" | ").append(s.paise()).append(" |\n");
        return sb.toString();                                  // the total was forgotten here
    }

    /* ---------------- template method ---------------- */
    abstract static class ReportExporter {
        /* the template: final, so no subclass can change the order of the steps */
        final String export(List<Sale> rows) {
            StringBuilder sb = new StringBuilder();
            sb.append(header());
            long total = 0;
            for (Sale s : rows) { sb.append(row(s)); total += s.paise(); }
            sb.append(footer(total));
            return sb.toString();
        }
        protected abstract String header();                    // a step every subclass must write
        protected abstract String row(Sale s);
        protected String footer(long total) { return ""; }     // a hook: optional, has a default
    }

    static final class CsvExporter extends ReportExporter {
        protected String header() { return "sku,qty,paise\n"; }
        protected String row(Sale s) { return s.sku() + "," + s.qty() + "," + s.paise() + "\n"; }
        @Override protected String footer(long total) { return "total,," + total + "\n"; }
    }

    static final class MarkdownExporter extends ReportExporter {
        protected String header() { return "| sku | qty | paise |\n|---|---|---|\n"; }
        protected String row(Sale s) { return "| " + s.sku() + " | " + s.qty() + " | " + s.paise() + " |\n"; }
    }

    /* ---------------- the same job as a strategy (composition) ---------------- */
    record Format(String header, Function<Sale, String> row) {}

    static String export(List<Sale> rows, Format f) {
        StringBuilder sb = new StringBuilder(f.header());
        for (Sale s : rows) sb.append(f.row().apply(s));
        return sb.toString();
    }

    /* ---------------- JDK: AbstractList is a template ---------------- */
    static final class Evens extends AbstractList<Integer> {    // 0, 2, 4, ... (n numbers)
        private final int n;
        Evens(int n) { this.n = n; }
        @Override public Integer get(int i) { java.util.Objects.checkIndex(i, n); return 2 * i; }
        @Override public int size() { return n; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: the two copies drifted
        assert csvBefore(SALES).endsWith("total,,90000\n");
        assert !markdownBefore(SALES).contains("total");

        // template method
        String csv = new CsvExporter().export(SALES);
        assert csv.equals("sku,qty,paise\ntea,2,50000\nmug,1,40000\ntotal,,90000\n");
        String md = new MarkdownExporter().export(SALES);
        assert md.startsWith("| sku | qty | paise |\n|---|---|---|\n| tea | 2 | 50000 |");
        assert !md.contains("total");                             // the hook's default: no footer
        assert csv.equals(csvBefore(SALES));

        // strategy: same output, chosen by passing an object instead of subclassing
        Format csvFormat = new Format("sku,qty,paise\n", s -> s.sku() + "," + s.qty() + "," + s.paise() + "\n");
        assert export(SALES, csvFormat).equals("sku,qty,paise\ntea,2,50000\nmug,1,40000\n");

        // AbstractList: two methods written, the rest inherited
        List<Integer> ev = new Evens(5);
        assert ev.contains(8) && !ev.contains(3);
        assert ev.indexOf(6) == 3;
        assert ev.subList(1, 3).equals(List.of(2, 4));
        assert ev.equals(List.of(0, 2, 4, 6, 8)) && ev.hashCode() == List.of(0, 2, 4, 6, 8).hashCode();
        int sum = 0;
        for (int x : ev) sum += x;                                // iterator() inherited too
        assert sum == 20;
        try { ev.add(10); assert false; } catch (UnsupportedOperationException e) { /* add was not written */ }

        System.out.println("before: the Markdown copy forgot the total");
        System.out.println("template: export() is final; CSV fills the footer hook, Markdown keeps the default");
        System.out.println("AbstractList: get + size gave contains, indexOf, subList, equals, iterator");
        System.out.println("TemplateMethod: OK");
    }
}
