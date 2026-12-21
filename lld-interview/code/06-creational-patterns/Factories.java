import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/* Page 06 · Creational patterns: the factory family, on one report exporter.
   A report can be written as CSV or JSON, and XML is the "new product" that arrives later.
   Before       every caller picks the class with its own if-chain (three places to edit for XML).
   Simple       one static method holds the only switch (one place to edit).
   Static       a named static method on a type instead of a constructor (List.of, Integer.valueOf).
   Factory      the GoF pattern: a base class runs the steps and calls an abstract createWriter();
   method       each subclass decides which writer. XML is a new subclass; nothing old is edited.
   Registry     a map from a format name to a constructor reference, filled at start-up.
   main() asserts that every version writes the same text and shows what XML costs in each. */
public class Factories {

    record Row(String sku, int qty) {}

    /* ---------------- the products ---------------- */
    interface RowWriter {
        String write(List<Row> rows);
    }

    static final class CsvWriter implements RowWriter {
        public String write(List<Row> rows) {
            StringBuilder sb = new StringBuilder("sku,qty");
            for (Row r : rows) sb.append('\n').append(r.sku()).append(',').append(r.qty());
            return sb.toString();
        }
    }

    static final class JsonWriter implements RowWriter {
        public String write(List<Row> rows) {
            List<String> items = new ArrayList<>();
            for (Row r : rows) items.add("{\"sku\":\"" + r.sku() + "\",\"qty\":" + r.qty() + "}");
            return "[" + String.join(",", items) + "]";
        }
    }

    /* The new product. Adding it is the test of each design below. */
    static final class XmlWriter implements RowWriter {
        public String write(List<Row> rows) {
            StringBuilder sb = new StringBuilder("<rows>");
            for (Row r : rows) sb.append("<row sku=\"").append(r.sku()).append("\" qty=\"").append(r.qty()).append("\"/>");
            return sb.append("</rows>").toString();
        }
    }

    /* ---------------- before: every caller chooses the class ---------------- */
    static String nightlyJob(String format, List<Row> rows) {
        RowWriter w;
        if (format.equals("csv")) w = new CsvWriter();
        else if (format.equals("json")) w = new JsonWriter();
        else throw new IllegalArgumentException("unknown format " + format);
        return w.write(rows);
    }

    static String downloadReport(String format, List<Row> rows) {   // the same chain, copied
        RowWriter w = format.equals("json") ? new JsonWriter() : new CsvWriter();   // and already different:
        return w.write(rows);                                        // an unknown format silently gives CSV
    }

    /* ---------------- simple factory: the one place that knows the classes ---------------- */
    static final class Writers {
        private Writers() {}

        static RowWriter create(String format) {
            return switch (format) {
                case "csv" -> new CsvWriter();
                case "json" -> new JsonWriter();
                default -> throw new IllegalArgumentException("unknown format " + format);
            };
        }
    }

    /* ---------------- static factory method: a named method instead of a constructor ---------------- */
    record Money(long paise) {
        private static final Money ZERO = new Money(0);

        Money {
            if (paise < 0) throw new IllegalArgumentException("negative money");
        }

        static Money ofRupees(long rupees) { return rupees == 0 ? ZERO : new Money(rupees * 100); }

        static Money ofPaise(long paise) { return paise == 0 ? ZERO : new Money(paise); }
    }

    /* ---------------- factory method (GoF) ---------------- */
    /* Before: the steps are tied to one writer, so JSON means copying the whole method. */
    static final class CsvOnlyExport {
        String export(List<Row> rows) {
            List<Row> kept = new ArrayList<>();
            for (Row r : rows) if (r.qty() > 0) kept.add(r);
            kept.sort(Comparator.comparing(Row::sku));
            return new CsvWriter().write(kept);          // the one line that differs per format
        }
    }

    abstract static class ReportExporter {
        final List<String> audit = new ArrayList<>();

        /* The factory method: each subclass decides which writer to make. */
        protected abstract RowWriter createWriter();

        /* The steps every export shares. They never name a concrete writer. */
        public final String export(List<Row> rows) {
            List<Row> kept = new ArrayList<>();
            for (Row r : rows) if (r.qty() > 0) kept.add(r);
            kept.sort(Comparator.comparing(Row::sku));
            RowWriter w = createWriter();
            audit.add(getClass().getSimpleName() + " wrote " + kept.size() + " rows");
            return w.write(kept);
        }
    }

    static final class CsvExporter extends ReportExporter {
        protected RowWriter createWriter() { return new CsvWriter(); }
    }

    static final class JsonExporter extends ReportExporter {
        protected RowWriter createWriter() { return new JsonWriter(); }
    }

    /* Added later: one new subclass. ReportExporter, CsvExporter and JsonExporter are not opened. */
    static final class XmlExporter extends ReportExporter {
        protected RowWriter createWriter() { return new XmlWriter(); }
    }

    /* ---------------- registry: a map from name to constructor ---------------- */
    static final class WriterRegistry {
        private final Map<String, Supplier<RowWriter>> makers = new HashMap<>();

        void register(String format, Supplier<RowWriter> maker) {
            if (makers.putIfAbsent(format, maker) != null)
                throw new IllegalStateException("format already registered: " + format);
        }

        RowWriter create(String format) {
            Supplier<RowWriter> maker = makers.get(format);
            if (maker == null) throw new IllegalArgumentException("unknown format " + format);
            return maker.get();                          // a new writer on every call
        }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<Row> rows = List.of(new Row("tea", 3), new Row("cup", 0), new Row("mug", 1));
        String csv = "sku,qty\ntea,3\ncup,0\nmug,1";

        // Before: two callers, two copies of the choice, and they already disagree.
        assert nightlyJob("csv", rows).equals(csv);
        assert throwsOn(() -> nightlyJob("xml", rows));                   // XML means editing this...
        assert downloadReport("xml", rows).equals(csv);                    // ...and this one silently gives CSV

        // Simple factory: one switch. XML is still an edit here, but only here.
        assert Writers.create("csv").write(rows).equals(csv);
        assert Writers.create("json").write(rows).startsWith("[{\"sku\":\"tea\"");
        assert throwsOn(() -> Writers.create("xml"));
        assert Writers.create("csv") != Writers.create("csv");            // a new object each call

        // Static factory methods: names say the unit, and zero is a shared, cached object.
        assert Money.ofRupees(5).equals(Money.ofPaise(500));
        assert Money.ofRupees(0) == Money.ofPaise(0);
        assert List.of(1).getClass() != List.of(1, 2, 3).getClass();       // the JDK picks a hidden class by size
        assert Integer.valueOf(127) == Integer.valueOf(127);               // cached
        enum Small { A, B }
        assert EnumSet.noneOf(Small.class).getClass().getSimpleName().equals("RegularEnumSet");

        // Factory method: the shared steps run once, in the base class, for every format.
        String sorted = "sku,qty\nmug,1\ntea,3";
        assert new CsvOnlyExport().export(rows).equals(sorted);
        CsvExporter csvEx = new CsvExporter();
        assert csvEx.export(rows).equals(sorted);
        assert new JsonExporter().export(rows).equals("[{\"sku\":\"mug\",\"qty\":1},{\"sku\":\"tea\",\"qty\":3}]");
        assert csvEx.audit.equals(List.of("CsvExporter wrote 2 rows"));
        XmlExporter xmlEx = new XmlExporter();                              // the new product: one new class
        assert xmlEx.export(rows).equals("<rows><row sku=\"mug\" qty=\"1\"/><row sku=\"tea\" qty=\"3\"/></rows>");

        // Registry: XML is one more line at start-up.
        WriterRegistry reg = new WriterRegistry();
        reg.register("csv", CsvWriter::new);
        reg.register("json", JsonWriter::new);
        assert throwsOn(() -> reg.create("xml"));
        reg.register("xml", XmlWriter::new);
        assert reg.create("xml").write(List.of(new Row("tea", 3))).equals("<rows><row sku=\"tea\" qty=\"3\"/></rows>");
        assert reg.create("csv").write(rows).equals(csv);
        assert throwsOn(() -> reg.register("csv", JsonWriter::new));      // a name cannot be taken twice

        System.out.println("before: XML needs edits in 2 callers, and they already disagree");
        System.out.println("simple factory: one switch, one edit for XML");
        System.out.println("factory method: XmlExporter added, base steps untouched");
        System.out.println("registry: XML is one register() line");
        System.out.println("Factories: OK");
    }
}
