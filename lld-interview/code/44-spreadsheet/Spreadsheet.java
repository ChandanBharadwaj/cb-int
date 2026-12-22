import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.LinkedList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/* Page 44 · Design a spreadsheet.
   - Addr        a cell address as a value object: "B3" is row 2, column 1 (both counted from 0).
   - Value       what a cell shows: Num, Text, Empty, or an Err (#DIV/0!, #REF!, #CYCLE!, #VALUE!, #NAME?, #ERROR!).
   - Expr        a formula as a tree (the interpreter and composite patterns): NumLit, Ref, Range, Neg, Binary,
                 Call, RefError. Each node can evaluate itself, list the cells it reads, print itself back as
                 text, and rewrite itself when a row is deleted.
   - Parser      a small recursive-descent parser: + - * / with the usual precedence, brackets, unary minus,
                 cell references, ranges, and function calls such as SUM(A1:A3, 2).
   - Functions   a registry of SheetFunction strategies (SUM, AVG, MIN, MAX). A new function is one class
                 and one register line; the parser and the sheet do not change.
   - DependencyGraph  the edges in both directions: precedents (the cells a cell reads) and dependents (the
                 cells that read it). It swaps a cell's edges, finds what is downstream, and finds loops.
   - Sheet       a sparse map of cells and one DependencyGraph. An edit parses the input, checks for a
                 cycle BEFORE changing anything, swaps the cell's edges, then recalculates every cell downstream
                 in topological order (Kahn's algorithm), so each runs once, after its inputs. A cell whose
                 inputs did not change is skipped. Observers hear only about values that really changed, once,
                 after every value is final. Edits are commands with undo and redo.
   - SheetService  many users, one sheet: every edit runs on one writer thread, in arrival order.
   Checks in main: parsing and precedence, the recalculation order, errors and empty cells, cycles (rejected,
   or marked #CYCLE!), observers and the early cut-off, why order matters (one pass in sheet order is stale),
   deleting a row (#REF!), undo and redo, 3000 random edits checked against a from-scratch recompute, and real
   threads editing through the single writer. */
public class Spreadsheet {

    // ---------------------------------------------------------------- addresses

    /** A cell address. A value object: two Addr with the same row and column are equal. */
    record Addr(int row, int col) implements Comparable<Addr> {
        Addr {
            if (row < 0 || col < 0) throw new IllegalArgumentException("bad address");
        }
        static Addr of(String text) {
            String t = text.trim().toUpperCase(Locale.ROOT);
            int i = 0, col = 0;
            while (i < t.length() && t.charAt(i) >= 'A' && t.charAt(i) <= 'Z') { col = col * 26 + (t.charAt(i) - 'A' + 1); i++; }
            String digits = t.substring(i);
            if (i == 0 || digits.isEmpty() || !digits.chars().allMatch(Character::isDigit) || digits.length() > 7)
                throw new IllegalArgumentException("not a cell address: " + text);
            int row = Integer.parseInt(digits);
            if (row < 1) throw new IllegalArgumentException("rows start at 1: " + text);
            return new Addr(row - 1, col - 1);
        }
        @Override public String toString() {
            StringBuilder sb = new StringBuilder();
            for (int c = col + 1; c > 0; c = (c - 1) / 26) sb.append((char) ('A' + (c - 1) % 26));
            return sb.reverse().toString() + (row + 1);
        }
        /** Reading order: row by row, left to right. */
        @Override public int compareTo(Addr o) { return row != o.row ? Integer.compare(row, o.row) : Integer.compare(col, o.col); }
    }

    // ---------------------------------------------------------------- values

    sealed interface Value permits Num, Text, Err, Empty {}

    record Num(double v) implements Value {
        @Override public String toString() {
            return v == Math.rint(v) && Math.abs(v) < 1e15 ? Long.toString((long) v) : Double.toString(v);
        }
    }
    record Text(String s) implements Value {
        @Override public String toString() { return s; }
    }
    enum Err implements Value {
        DIV0("#DIV/0!"), REF("#REF!"), CYCLE("#CYCLE!"), VALUE("#VALUE!"), NAME("#NAME?"), PARSE("#ERROR!");
        final String shown;
        Err(String shown) { this.shown = shown; }
        @Override public String toString() { return shown; }
    }
    enum Empty implements Value {
        EMPTY;
        @Override public String toString() { return ""; }
    }

    /** The example rule for arithmetic: an empty cell counts as 0, text is not a number (#VALUE!). */
    static Double number(Value v) {
        if (v instanceof Num n) return n.v();
        if (v == Empty.EMPTY) return 0.0;
        return null;
    }

    // ---------------------------------------------------------------- formulas as trees

    /** Where a formula reads cell values from. The Sheet is one; a test oracle is another. */
    @FunctionalInterface
    interface Cells { Value valueOf(Addr a); }

    sealed interface Expr permits NumLit, Ref, Range, Neg, Binary, Call, RefError {
        Value eval(Cells cells);
        void reads(Consumer<Addr> out);          // every cell this formula reads
        String show();                           // the formula as text again
        Expr deleteRow(int row);                 // the same formula after a row is deleted
        default int prec() { return 9; }         // binding strength, for printing brackets
    }

    record NumLit(double v) implements Expr {
        public Value eval(Cells cells) { return new Num(v); }
        public void reads(Consumer<Addr> out) {}
        public String show() { return new Num(v).toString(); }
        public Expr deleteRow(int row) { return this; }
    }

    record Ref(Addr at) implements Expr {
        public Value eval(Cells cells) { return cells.valueOf(at); }
        public void reads(Consumer<Addr> out) { out.accept(at); }
        public String show() { return at.toString(); }
        public Expr deleteRow(int row) {
            if (at.row() == row) return new RefError();                       // the cell is gone
            return at.row() > row ? new Ref(new Addr(at.row() - 1, at.col())) : this;
        }
    }

    /** A rectangle of cells, from the top-left corner to the bottom-right one. Only meaningful inside a function. */
    record Range(Addr from, Addr to) implements Expr {
        Range {
            Addr a = from, b = to;
            from = new Addr(Math.min(a.row(), b.row()), Math.min(a.col(), b.col()));
            to = new Addr(Math.max(a.row(), b.row()), Math.max(a.col(), b.col()));
        }
        List<Addr> cells() {
            List<Addr> out = new ArrayList<>();
            for (int r = from.row(); r <= to.row(); r++)
                for (int c = from.col(); c <= to.col(); c++) out.add(new Addr(r, c));
            return out;
        }
        public Value eval(Cells cells) { return Err.VALUE; }                   // "=A1:A3" alone is not a number
        public void reads(Consumer<Addr> out) { cells().forEach(out); }
        public String show() { return from + ":" + to; }
        public Expr deleteRow(int row) {
            if (from.row() == row && to.row() == row) return new RefError();   // the whole range is gone
            int r0 = from.row() > row ? from.row() - 1 : from.row();
            int r1 = to.row() >= row ? to.row() - 1 : to.row();                // the range shrinks by one row
            return new Range(new Addr(r0, from.col()), new Addr(r1, to.col()));
        }
    }

    record Neg(Expr e) implements Expr {
        public Value eval(Cells cells) {
            Value v = e.eval(cells);
            if (v instanceof Err) return v;
            Double x = number(v);
            return x == null ? Err.VALUE : new Num(-x);
        }
        public void reads(Consumer<Addr> out) { e.reads(out); }
        public String show() { return "-" + (e.prec() < 9 ? "(" + e.show() + ")" : e.show()); }
        public Expr deleteRow(int row) { return new Neg(e.deleteRow(row)); }
    }

    record Binary(char op, Expr l, Expr r) implements Expr {
        public int prec() { return op == '+' || op == '-' ? 1 : 2; }
        public Value eval(Cells cells) {
            Value a = l.eval(cells), b = r.eval(cells);
            if (a instanceof Err) return a;                                    // errors flow upwards
            if (b instanceof Err) return b;
            Double x = number(a), y = number(b);
            if (x == null || y == null) return Err.VALUE;                      // text in arithmetic
            return switch (op) {
                case '+' -> new Num(x + y);
                case '-' -> new Num(x - y);
                case '*' -> new Num(x * y);
                default -> y == 0 ? Err.DIV0 : new Num(x / y);
            };
        }
        public void reads(Consumer<Addr> out) { l.reads(out); r.reads(out); }
        public String show() {
            String a = l.prec() < prec() ? "(" + l.show() + ")" : l.show();
            boolean wrap = r.prec() < prec() || (r.prec() == prec() && (op == '-' || op == '/'));
            return a + op + (wrap ? "(" + r.show() + ")" : r.show());
        }
        public Expr deleteRow(int row) { return new Binary(op, l.deleteRow(row), r.deleteRow(row)); }
    }

    /** A function call. fn is null when the name is unknown: the cell then shows #NAME?. */
    record Call(String name, SheetFunction fn, List<Expr> args) implements Expr {
        public Value eval(Cells cells) {
            if (fn == null) return Err.NAME;
            List<Value> vals = new ArrayList<>();
            for (Expr a : args) {
                if (a instanceof Range r) for (Addr x : r.cells()) vals.add(cells.valueOf(x));  // a range gives many values
                else vals.add(a.eval(cells));
            }
            return fn.apply(vals);
        }
        public void reads(Consumer<Addr> out) { args.forEach(a -> a.reads(out)); }
        public String show() { return name + "(" + args.stream().map(Expr::show).collect(Collectors.joining(",")) + ")"; }
        public Expr deleteRow(int row) { return new Call(name, fn, args.stream().map(a -> a.deleteRow(row)).toList()); }
    }

    /** What a reference becomes when its cell was deleted. */
    record RefError() implements Expr {
        public Value eval(Cells cells) { return Err.REF; }
        public void reads(Consumer<Addr> out) {}
        public String show() { return "#REF!"; }
        public Expr deleteRow(int row) { return this; }
    }

    // ---------------------------------------------------------------- functions: a registry of strategies

    @FunctionalInterface
    interface SheetFunction { Value apply(List<Value> args); }

    /** AVG as its own class: adding a function is one class like this and one register line. */
    static final class Avg implements SheetFunction {
        public Value apply(List<Value> args) {
            return numbers(args, xs -> xs.isEmpty() ? Err.DIV0
                    : new Num(xs.stream().mapToDouble(Double::doubleValue).sum() / xs.size()));
        }
    }

    /** The rule shared by SUM, AVG, MIN and MAX: an error wins; numbers count; empty cells and text are skipped. */
    static Value numbers(List<Value> args, Function<List<Double>, Value> f) {
        List<Double> xs = new ArrayList<>();
        for (Value v : args) {
            if (v instanceof Err) return v;
            if (v instanceof Num n) xs.add(n.v());
        }
        return f.apply(xs);
    }

    static final class Functions {
        private final Map<String, SheetFunction> byName = new HashMap<>();
        Functions register(String name, SheetFunction f) { byName.put(name.toUpperCase(Locale.ROOT), f); return this; }
        SheetFunction find(String name) { return byName.get(name.toUpperCase(Locale.ROOT)); }

        static Functions standard() {
            return new Functions()
                .register("SUM", a -> numbers(a, xs -> new Num(xs.stream().mapToDouble(Double::doubleValue).sum())))
                .register("MIN", a -> numbers(a, xs -> new Num(xs.stream().mapToDouble(Double::doubleValue).min().orElse(0))))
                .register("MAX", a -> numbers(a, xs -> new Num(xs.stream().mapToDouble(Double::doubleValue).max().orElse(0))))
                .register("AVG", new Avg())
                .register("AVERAGE", new Avg());                               // the name spreadsheet apps use
        }
    }

    // ---------------------------------------------------------------- the parser

    static final class ParseError extends RuntimeException {
        ParseError(String m) { super(m); }
    }

    /** Recursive descent: one method per level of the grammar. A lower level binds tighter, so * and / are
        grouped before + and -.
          expr   := term   (('+' | '-') term)*
          term   := factor (('*' | '/') factor)*
          factor := number | cell | cell ':' cell | NAME '(' [expr (',' expr)*] ')' | '(' expr ')' | '-' factor */
    static final class Parser {
        private final String s;
        private final Functions fns;
        private int i;

        private Parser(String s, Functions fns) { this.s = s; this.fns = fns; }

        static Expr parse(String text, Functions fns) {
            Parser p = new Parser(text, fns);
            Expr e = p.expr();
            if (p.peek() != 0) throw new ParseError("unexpected '" + p.s.charAt(p.i) + "' at " + p.i);
            return e;
        }
        private char peek() {
            while (i < s.length() && s.charAt(i) == ' ') i++;
            return i < s.length() ? s.charAt(i) : 0;
        }
        private void expect(char c) {
            if (peek() != c) throw new ParseError("expected '" + c + "' at " + i);
            i++;
        }
        private Expr expr() {
            Expr e = term();
            while (peek() == '+' || peek() == '-') { char op = s.charAt(i++); e = new Binary(op, e, term()); }
            return e;
        }
        private Expr term() {
            Expr e = factor();
            while (peek() == '*' || peek() == '/') { char op = s.charAt(i++); e = new Binary(op, e, factor()); }
            return e;
        }
        private Expr factor() {
            char c = peek();
            if (c == '(') { i++; Expr e = expr(); expect(')'); return e; }
            if (c == '-') { i++; return new Neg(factor()); }
            if (Character.isDigit(c) || c == '.') return number();
            if (s.startsWith("#REF!", i)) { i += 5; return new RefError(); }
            if (Character.isLetter(c)) {
                int start = i;
                while (i < s.length() && Character.isLetter(s.charAt(i))) i++;
                String word = s.substring(start, i).toUpperCase(Locale.ROOT);
                if (peek() == '(') { i++; return call(word); }
                Addr a = cell(start);
                if (peek() == ':') { i++; peek(); return new Range(a, cell(i)); }
                return new Ref(a);
            }
            throw new ParseError(c == 0 ? "the formula ends too early" : "unexpected '" + c + "' at " + i);
        }
        private Addr cell(int start) {
            i = start;
            while (i < s.length() && Character.isLetter(s.charAt(i))) i++;
            while (i < s.length() && Character.isDigit(s.charAt(i))) i++;
            try { return Addr.of(s.substring(start, i)); }
            catch (IllegalArgumentException e) { throw new ParseError(e.getMessage()); }
        }
        private Expr call(String name) {
            List<Expr> args = new ArrayList<>();
            if (peek() == ')') { i++; return new Call(name, fns.find(name), args); }
            while (true) {
                args.add(expr());
                if (peek() != ',') break;
                i++;
            }
            expect(')');
            return new Call(name, fns.find(name), args);
        }
        private Expr number() {
            int start = i;
            while (i < s.length() && (Character.isDigit(s.charAt(i)) || s.charAt(i) == '.')) i++;
            try { return new NumLit(Double.parseDouble(s.substring(start, i))); }
            catch (NumberFormatException e) { throw new ParseError("bad number " + s.substring(start, i)); }
        }
    }

    // ---------------------------------------------------------------- the sheet

    interface CellListener { void changed(Addr at, Value before, Value now); }

    static final class CycleException extends RuntimeException {
        final List<Addr> path;
        CycleException(List<Addr> path) { super("circular reference " + path); this.path = path; }
    }

    enum CyclePolicy { REJECT, MARK }

    /** One edit, kept for undo: the cell, its input before and after. */
    record Edit(Addr at, String before, String after) {}

    /** The raw input and what it means. formula is null for a typed value; then literal is the value. */
    static final class Cell {
        final String raw;
        final Expr formula;
        final Value literal;
        Value value = Empty.EMPTY;
        Cell(String raw, Expr formula, Value literal) { this.raw = raw; this.formula = formula; this.literal = literal; }
    }

    private static final Pattern NUMBER = Pattern.compile("-?(\\d+\\.?\\d*|\\.\\d+)");

    /** Who reads whom, kept in both directions so both questions are one map lookup. */
    static final class DependencyGraph {
        private final Map<Addr, Set<Addr>> precedents = new HashMap<>();   // A1 -> the cells A1 reads
        private final Map<Addr, Set<Addr>> dependents = new HashMap<>();   // A1 -> the cells that read A1

        Set<Addr> precedentsOf(Addr a) { return precedents.getOrDefault(a, Set.of()); }
        Set<Addr> dependentsOf(Addr a) { return dependents.getOrDefault(a, Set.of()); }
        void clear() { precedents.clear(); dependents.clear(); }

        /** Replace the edges of `at`: remove the old "reads" edges in both maps, add the new ones. */
        void setPrecedents(Addr at, Set<Addr> reads) {
            for (Addr p : precedentsOf(at)) {
                Set<Addr> ds = dependents.get(p);
                ds.remove(at);
                if (ds.isEmpty()) dependents.remove(p);
            }
            if (reads.isEmpty()) precedents.remove(at); else precedents.put(at, new LinkedHashSet<>(reads));
            for (Addr p : reads) dependents.computeIfAbsent(p, x -> new LinkedHashSet<>()).add(at);
        }

        /* Would "at reads `reads`" close a loop? Yes if at reads itself, or if a cell it would read already
           depends on at. Walk the dependents of at (depth first); meeting a cell in `reads` means yes, and the
           walk gives the loop: at is read by ... is read by x, and at would read x. */
        List<Addr> findCycle(Addr at, Set<Addr> reads) {
            if (reads.isEmpty()) return null;
            Map<Addr, Addr> cameFrom = new HashMap<>();
            cameFrom.put(at, null);
            Deque<Addr> stack = new ArrayDeque<>(List.of(at));
            while (!stack.isEmpty()) {
                Addr a = stack.pop();
                if (reads.contains(a)) {
                    LinkedList<Addr> path = new LinkedList<>();
                    for (Addr x = a; x != null; x = cameFrom.get(x)) path.addFirst(x);
                    path.addLast(at);
                    return path;
                }
                for (Addr d : dependentsOf(a)) if (!cameFrom.containsKey(d)) { cameFrom.put(d, a); stack.push(d); }
            }
            return null;
        }

        /** Every cell downstream of `from` (included), by a breadth-first walk over the dependents. */
        Set<Addr> downstream(Collection<Addr> from) {
            Set<Addr> seen = new LinkedHashSet<>();
            Deque<Addr> todo = new ArrayDeque<>(from);
            while (!todo.isEmpty()) { Addr a = todo.poll(); if (seen.add(a)) todo.addAll(dependentsOf(a)); }
            return seen;
        }
    }

    static final class Sheet implements Cells {
        private final Map<Addr, Cell> cells = new HashMap<>();             // sparse: only cells that hold something
        private final DependencyGraph graph = new DependencyGraph();
        private final Map<Addr, List<CellListener>> watchers = new HashMap<>();
        private final List<CellListener> watchAll = new ArrayList<>();
        private final Deque<Edit> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
        private final Functions functions;
        private final CyclePolicy policy;
        int evaluations;                                                     // how many formulas ran, for tests

        Sheet(Functions functions, CyclePolicy policy) { this.functions = functions; this.policy = policy; }
        Sheet() { this(Functions.standard(), CyclePolicy.REJECT); }

        public Value valueOf(Addr a) { Cell c = cells.get(a); return c == null ? Empty.EMPTY : c.value; }
        Value valueOf(String a) { return valueOf(Addr.of(a)); }
        String raw(Addr a) { Cell c = cells.get(a); return c == null ? "" : c.raw; }
        DependencyGraph graph() { return graph; }
        Map<Addr, Value> values() {
            Map<Addr, Value> out = new HashMap<>();
            cells.forEach((a, c) -> out.put(a, c.value));
            return out;
        }

        void subscribe(Addr a, CellListener l) { watchers.computeIfAbsent(a, x -> new ArrayList<>()).add(l); }
        void subscribeAll(CellListener l) { watchAll.add(l); }

        /** Change one cell and record the change for undo. Returns the cells recalculated, in order. */
        List<Addr> edit(String at, String raw) { return edit(Addr.of(at), raw); }
        List<Addr> edit(Addr at, String raw) {
            String before = raw(at);
            List<Addr> order = set(at, raw);                                  // throws before any change on a cycle
            undo.push(new Edit(at, before, raw));
            redo.clear();
            return order;
        }
        boolean undo() {
            Edit e = undo.poll();
            if (e == null) return false;
            set(e.at(), e.before());
            redo.push(e);
            return true;
        }
        boolean redo() {
            Edit e = redo.poll();
            if (e == null) return false;
            set(e.at(), e.after());
            undo.push(e);
            return true;
        }

        private List<Addr> set(Addr at, String raw) {
            Cell next = parse(raw);
            Set<Addr> reads = new LinkedHashSet<>();
            if (next.formula != null) next.formula.reads(reads::add);
            List<Addr> cycle = graph.findCycle(at, reads);                    // 1. check before changing anything
            if (cycle != null && policy == CyclePolicy.REJECT) throw new CycleException(cycle);
            next.value = valueOf(at);                                         // 2. commit: the old value, for comparing
            cells.put(at, next);
            graph.setPrecedents(at, reads);                                   // 3. swap the edges
            List<Addr> order = recalc(Set.of(at));                            // 4. recalculate downstream
            if (raw.isEmpty()) cells.remove(at);                              // a cleared cell takes no memory
            return order;
        }

        private Cell parse(String raw) {
            if (raw.startsWith("=")) {
                try { return new Cell(raw, Parser.parse(raw.substring(1), functions), null); }
                catch (ParseError e) { return new Cell(raw, null, Err.PARSE); }
            }
            if (raw.isEmpty()) return new Cell(raw, null, Empty.EMPTY);
            if (NUMBER.matcher(raw.trim()).matches()) return new Cell(raw, null, new Num(Double.parseDouble(raw.trim())));
            return new Cell(raw, null, new Text(raw));
        }

        /** Recalculate every cell downstream of `edited`, each once, after the cells it reads. */
        private List<Addr> recalc(Set<Addr> edited) {
            // 1. everything downstream of the edit
            Set<Addr> affected = graph.downstream(edited);
            // 2. Kahn's algorithm: count, for each cell, the affected cells it still waits for
            Map<Addr, Integer> waiting = new HashMap<>();
            Deque<Addr> ready = new ArrayDeque<>();
            for (Addr a : affected) {
                int n = 0;
                for (Addr p : graph.precedentsOf(a)) if (affected.contains(p)) n++;
                waiting.put(a, n);
                if (n == 0) ready.add(a);
            }
            List<Addr> order = new ArrayList<>();
            Map<Addr, Value> before = new LinkedHashMap<>();                 // cells whose value changed: old value
            while (!ready.isEmpty()) {
                Addr a = ready.poll();
                order.add(a);
                boolean inputsMoved = edited.contains(a) || graph.precedentsOf(a).stream().anyMatch(before::containsKey);
                if (inputsMoved) store(a, evaluate(a), before);              // else: same inputs, same value
                for (Addr d : graph.dependentsOf(a)) if (waiting.merge(d, -1, Integer::sum) == 0) ready.add(d);
            }
            // 3. cells still waiting are on a loop or read one (only possible with CyclePolicy.MARK)
            for (Addr a : affected) if (waiting.get(a) > 0) store(a, Err.CYCLE, before);
            // 4. tell observers once per changed cell, after every value is final
            before.forEach((a, old) -> notify(a, old, valueOf(a)));
            return order;
        }

        private Value evaluate(Addr a) {
            Cell c = cells.get(a);
            if (c.formula == null) return c.literal;
            evaluations++;
            return c.formula.eval(this);
        }
        private void store(Addr a, Value now, Map<Addr, Value> before) {
            Cell c = cells.get(a);
            if (now.equals(c.value)) return;
            before.putIfAbsent(a, c.value);
            c.value = now;
        }
        private void notify(Addr a, Value old, Value now) {
            for (CellListener l : watchers.getOrDefault(a, List.of())) l.changed(a, old, now);
            for (CellListener l : watchAll) l.changed(a, old, now);
        }

        /** Delete one row: the cells below move up, references to the row become #REF!, references below shift.
            Kept small: the whole sheet is relinked and recalculated, and the undo history is cleared. */
        void deleteRow(int row) {
            Map<Addr, Cell> moved = new HashMap<>();
            cells.forEach((a, c) -> {
                if (a.row() == row) return;
                Addr to = a.row() > row ? new Addr(a.row() - 1, a.col()) : a;
                Cell n = c;
                if (c.formula != null) {
                    Expr f = c.formula.deleteRow(row);
                    n = new Cell("=" + f.show(), f, null);
                    n.value = c.value;
                }
                moved.put(to, n);
            });
            cells.clear();
            cells.putAll(moved);
            graph.clear();
            for (Addr a : new TreeSet<>(cells.keySet())) {
                Set<Addr> reads = new LinkedHashSet<>();
                Cell c = cells.get(a);
                if (c.formula != null) c.formula.reads(reads::add);
                graph.setPrecedents(a, reads);
            }
            undo.clear();
            redo.clear();
            recalc(new LinkedHashSet<>(new TreeSet<>(cells.keySet())));
        }

        /** Test oracle: every value computed again from nothing, by plain recursion (needs a sheet with no loop). */
        Map<Addr, Value> fromScratch() {
            Map<Addr, Value> memo = new HashMap<>();
            for (Addr a : cells.keySet()) scratch(a, memo);
            memo.keySet().retainAll(cells.keySet());
            return memo;
        }
        private Value scratch(Addr a, Map<Addr, Value> memo) {
            Value v = memo.get(a);
            if (v != null) return v;
            Cell c = cells.get(a);
            v = c == null ? Empty.EMPTY : c.formula == null ? c.literal : c.formula.eval(x -> scratch(x, memo));
            memo.put(a, v);
            return v;
        }
    }

    // ---------------------------------------------------------------- many users: one writer thread

    /** Every edit runs on one writer thread, in the order the edits arrive. Readers ask the same thread, so
        they never see a half-finished recalculation. The log is the order the edits were applied in. */
    static final class SheetService implements AutoCloseable {
        private final Sheet sheet;
        private final ExecutorService writer = Executors.newSingleThreadExecutor();
        private final List<Edit> log = new ArrayList<>();                    // touched only by the writer thread

        SheetService(Sheet sheet) { this.sheet = sheet; }

        CompletableFuture<Value> edit(Addr at, String raw) {
            return CompletableFuture.supplyAsync(() -> {
                String before = sheet.raw(at);
                sheet.edit(at, raw);                                          // a cycle fails the future; nothing changes
                log.add(new Edit(at, before, raw));
                return sheet.valueOf(at);
            }, writer);
        }
        <T> T query(Function<Sheet, T> q) { return CompletableFuture.supplyAsync(() -> q.apply(sheet), writer).join(); }
        List<Edit> log() { return query(s -> List.copyOf(log)); }
        @Override public void close() { writer.shutdown(); }
    }

    // ---------------------------------------------------------------- checks

    static Sheet sheet(String... pairs) {
        Sheet s = new Sheet();
        for (int i = 0; i < pairs.length; i += 2) s.edit(pairs[i], pairs[i + 1]);
        return s;
    }
    static String v(Sheet s, String a) { return s.valueOf(a).toString(); }
    static List<String> names(List<Addr> as) { return as.stream().map(Addr::toString).toList(); }
    static Value eval(String formula) { return Parser.parse(formula, Functions.standard()).eval(a -> Empty.EMPTY); }

    static void parsing() {
        assert Addr.of("A1").equals(new Addr(0, 0)) && Addr.of("b3").equals(new Addr(2, 1));
        assert Addr.of("AA10").toString().equals("AA10") && new Addr(0, 26).toString().equals("AA1");
        assert eval("1+2*3").equals(new Num(7)) : "* binds tighter than +";
        assert eval("(1+2)*3").equals(new Num(9));
        assert eval("10-4-3").equals(new Num(3)) : "left to right: (10-4)-3";
        assert eval("8/4/2").equals(new Num(1));
        assert eval("-2*3").equals(new Num(-6)) && eval("2*-3").equals(new Num(-6));
        assert eval("SUM(1, 2, 3) / 2").equals(new Num(3));
        Expr e = Parser.parse("SUM(A1:B2)*(C1-2)/-D4", Functions.standard());
        assert e.show().equals("SUM(A1:B2)*(C1-2)/-D4") : e.show();
        assert Parser.parse("1-(2-3)", Functions.standard()).show().equals("1-(2-3)");
        assert Parser.parse("(1-2)-3", Functions.standard()).show().equals("1-2-3");
        Set<Addr> reads = new LinkedHashSet<>();
        e.reads(reads::add);
        assert names(new ArrayList<>(reads)).equals(List.of("A1", "B1", "A2", "B2", "C1", "D4")) : reads;
        for (String bad : List.of("1+", "(1+2", "A", "1..2", "SUM(1,", "3 4", "A0+1"))
            try { Parser.parse(bad, Functions.standard()); assert false : "should not parse: " + bad; }
            catch (ParseError expected) { }
        System.out.println("parsing: precedence, left-to-right, unary minus, functions, printing back, bad input rejected: OK");
    }

    static Sheet example() {
        return sheet("A1", "10", "B1", "3", "C1", "=A1*B1",
                     "A2", "20", "B2", "2", "C2", "=A2*B2",
                     "A3", "5", "B3", "4", "C3", "=A3*B3",
                     "C4", "=SUM(C1:C3)", "D4", "=C4/10",
                     "A5", "=MAX(A1:A3)", "D5", "=C4+D4");
    }

    static void recalculation() {
        Sheet s = example();
        assert v(s, "C4").equals("90") && v(s, "D4").equals("9") && v(s, "D5").equals("99") && v(s, "A5").equals("20");
        assert names(new ArrayList<>(s.graph().dependentsOf(Addr.of("C4")))).equals(List.of("D4", "D5"));
        assert names(new ArrayList<>(s.graph().precedentsOf(Addr.of("D5")))).equals(List.of("C4", "D4"));
        s.evaluations = 0;
        List<Addr> order = s.edit("A1", "12");
        assert names(order).equals(List.of("A1", "C1", "A5", "C4", "D4", "D5")) : order;
        assert s.evaluations == 5 : "each formula downstream runs once: " + s.evaluations;
        assert v(s, "C1").equals("36") && v(s, "C4").equals("96") && v(s, "D4").equals("9.6") && v(s, "D5").equals("105.6");
        // changing a formula moves its edges: C4 no longer reads C3, so C3's dependents lose C4
        s.edit("C4", "=C1+C2");
        assert s.graph().dependentsOf(Addr.of("C3")).isEmpty() && v(s, "C4").equals("76");
        s.evaluations = 0;
        assert names(s.edit("B3", "100")).equals(List.of("B3", "C3")) && s.evaluations == 1 : "C4 is not downstream any more";
        // a long chain: A1 <- A2 <- ... <- A100, each one more than the cell above
        Sheet chain = new Sheet();
        chain.edit("A1", "1");
        for (int r = 2; r <= 100; r++) chain.edit("A" + r, "=A" + (r - 1) + "+1");
        chain.evaluations = 0;
        assert chain.edit("A1", "1000").size() == 100 && chain.evaluations == 99 && v(chain, "A100").equals("1099");
        System.out.println("recalculation: edges both ways, topological order, each cell once, edges move with the formula: OK");
    }

    static void errorsAndEmptyCells() {
        Sheet s = sheet("A1", "6", "B1", "0", "C1", "=A1/B1", "D1", "=C1+1", "E1", "=SUM(A1:D1)");
        assert s.valueOf("C1") == Err.DIV0 && s.valueOf("D1") == Err.DIV0 && s.valueOf("E1") == Err.DIV0 : "errors flow downstream";
        s.edit("B1", "3");
        assert v(s, "C1").equals("2") && v(s, "D1").equals("3") && v(s, "E1").equals("14") : "and clear again";
        s.edit("F1", "=Z99+1");
        assert v(s, "F1").equals("1") : "an empty cell counts as 0";
        s.edit("A2", "hello");
        s.edit("B2", "=A2+1");
        s.edit("C2", "=SUM(A1:A2, 4)");
        assert s.valueOf("B2") == Err.VALUE && v(s, "C2").equals("10") : "text: #VALUE! in arithmetic, skipped by SUM";
        s.edit("D2", "=AVG(G1:G5)");
        assert s.valueOf("D2") == Err.DIV0 : "the average of no numbers";
        s.edit("E2", "=FOO(1)");
        s.edit("F2", "=1+*2");
        s.edit("G2", "=A1:A3");
        assert s.valueOf("E2") == Err.NAME && s.valueOf("F2") == Err.PARSE && s.valueOf("G2") == Err.VALUE;
        assert s.raw(Addr.of("F2")).equals("=1+*2") : "the raw input is kept, so the user can fix it";
        s.edit("A1", "");
        assert v(s, "C1").equals("0") && s.raw(Addr.of("A1")).isEmpty() : "clearing a cell: readers see 0";
        System.out.println("errors: #DIV/0! flows downstream and clears, empty = 0, text, #NAME?, #ERROR!, #VALUE!: OK");
    }

    static void cycles() {
        Sheet s = sheet("C1", "5", "B1", "=C1+1", "A1", "=B1+1");
        try { s.edit("C1", "=A1+1"); assert false; }
        catch (CycleException e) { assert names(e.path).equals(List.of("C1", "B1", "A1", "C1")) : e.path; }
        assert s.raw(Addr.of("C1")).equals("5") && v(s, "A1").equals("7") : "a rejected edit changes nothing";
        assert s.graph().dependentsOf(Addr.of("A1")).isEmpty() : "and adds no edge";
        try { s.edit("D1", "=D1*2"); assert false; }
        catch (CycleException e) { assert names(e.path).equals(List.of("D1", "D1")); }
        s.edit("C1", "=D9+1");                                                 // not a loop: accepted
        assert v(s, "A1").equals("3");

        Sheet m = new Sheet(Functions.standard(), CyclePolicy.MARK);
        m.edit("A1", "=B1+1");
        m.edit("C1", "=A1*2");
        m.edit("B1", "=A1+1");                                                 // closes the loop A1 <-> B1
        assert m.valueOf("A1") == Err.CYCLE && m.valueOf("B1") == Err.CYCLE && m.valueOf("C1") == Err.CYCLE;
        m.edit("B1", "5");                                                     // break it
        assert v(m, "A1").equals("6") && v(m, "C1").equals("12");
        System.out.println("cycles: found before any change and rejected with the path, self-reference, or marked #CYCLE! and recovered: OK");
    }

    static void observers() {
        Sheet s = example();
        List<String> heard = new ArrayList<>();
        AtomicInteger d5 = new AtomicInteger();
        s.subscribeAll((a, before, now) -> heard.add(a + ":" + before + "->" + now));
        s.subscribe(Addr.of("D5"), (a, before, now) -> d5.incrementAndGet());
        s.edit("A1", "12");
        assert heard.equals(List.of("A1:10->12", "C1:30->36", "C4:90->96", "D4:9->9.6", "D5:99->105.6")) : heard;
        assert d5.get() == 1 : "A5 = MAX(A1:A3) stayed 20, so nobody heard about A5";
        heard.clear();
        s.edit("C1", "=B1*A1");                                                // a new formula, the same value
        assert heard.isEmpty() : "no value changed, so no notification";
        // the early cut-off: B1 = MAX(A1, 100) stays 100, so C1 below it is not recomputed
        Sheet c = sheet("A1", "5", "B1", "=MAX(A1,100)", "C1", "=B1+1");
        c.evaluations = 0;
        c.edit("A1", "6");
        assert c.evaluations == 1 && v(c, "C1").equals("101") : "only B1 ran: " + c.evaluations;
        System.out.println("observers: told once per changed value, after recalculation; unchanged values cut the work short: OK");
    }

    /* WRONG on purpose, for the comparison: one pass over the formulas in reading order (A1, B1, A2, ...),
       each reading whatever its inputs hold right now. A cell that reads a cell further down reads a stale value. */
    static Map<Addr, Value> onePassInSheetOrder(Sheet s, Map<Addr, Value> start) {
        Map<Addr, Value> vals = new HashMap<>(start);
        for (Addr a : new TreeSet<>(s.cells.keySet())) {
            Cell c = s.cells.get(a);
            if (c.formula != null) vals.put(a, c.formula.eval(x -> vals.getOrDefault(x, Empty.EMPTY)));
        }
        return vals;
    }

    static void orderMatters() {
        // B2 is the input; A2 = B2+1, B1 = A2*2, A1 = B1+A2. Reading order is the reverse of the dependency order.
        Sheet s = sheet("B2", "5", "A2", "=B2+1", "B1", "=A2*2", "A1", "=B1+A2");
        assert v(s, "A1").equals("18");
        Map<Addr, Value> start = s.values();
        start.put(Addr.of("B2"), new Num(10));                                 // the user types 10 into B2
        Map<Addr, Value> naive = onePassInSheetOrder(s, start);
        assert naive.get(Addr.of("A1")).equals(new Num(18)) && naive.get(Addr.of("B1")).equals(new Num(12)) : "stale";
        s.evaluations = 0;
        List<Addr> order = s.edit("B2", "10");
        assert names(order).equals(List.of("B2", "A2", "B1", "A1")) && s.evaluations == 3;
        assert v(s, "A1").equals("33") && v(s, "B1").equals("22") && v(s, "A2").equals("11");
        System.out.println("order: one pass in sheet order leaves A1 = 18 (stale); topological order gives 33 with 3 evaluations: OK");
    }

    static void deleteRow() {
        Sheet s = sheet("A1", "1", "A2", "2", "A3", "3", "B1", "=A2*10", "B4", "=SUM(A1:A3)", "C4", "=A3+1");
        s.deleteRow(1);                                                        // row 2 (counted from 0: 1)
        assert s.raw(Addr.of("B1")).equals("=#REF!*10") && s.valueOf("B1") == Err.REF : "the cell it read is gone";
        assert s.raw(Addr.of("B3")).equals("=SUM(A1:A2)") && v(s, "B3").equals("4") : "the range shrinks and moves up";
        assert s.raw(Addr.of("C3")).equals("=A2+1") && v(s, "C3").equals("4") : "references below shift up";
        assert v(s, "A2").equals("3") && s.valueOf("A3") == Empty.EMPTY;
        s.edit("A2", "30");
        assert v(s, "C3").equals("31") && v(s, "B3").equals("31") : "and the new edges work";
        System.out.println("delete a row: references to it become #REF!, ranges shrink, references below shift: OK");
    }

    static void undoRedo() {
        Sheet s = example();
        s.edit("A1", "12");
        s.edit("C4", "=C1");
        assert v(s, "D5").equals("39.6");
        assert s.undo() && v(s, "C4").equals("96") && v(s, "D5").equals("105.6");
        assert s.undo() && v(s, "A1").equals("10") && v(s, "D5").equals("99");
        assert s.redo() && v(s, "D5").equals("105.6");
        s.edit("B1", "1");                                                     // a new edit clears redo
        assert !s.redo() && v(s, "C1").equals("12");
        try { s.edit("A1", "=D5"); assert false; } catch (CycleException expected) { }
        assert s.undo() && v(s, "C1").equals("36") : "a rejected edit is not an undo step";
        System.out.println("undo/redo: each edit is a command (cell, input before, input after); redo is cleared by a new edit: OK");
    }

    static String randomRaw(Random r, int rows, int cols) {
        String a = new Addr(r.nextInt(rows), r.nextInt(cols)).toString(), b = new Addr(r.nextInt(rows), r.nextInt(cols)).toString();
        return switch (r.nextInt(7)) {
            case 0 -> Integer.toString(r.nextInt(20) - 5);
            case 1 -> "=" + a + "+" + b;
            case 2 -> "=" + a + "*2-" + b;
            case 3 -> "=SUM(" + a + ":" + b + ")";
            case 4 -> "=" + a + "/" + b;
            case 5 -> "=MAX(" + a + "," + b + ",1)";
            default -> "";
        };
    }

    static void randomEditsAgree() {
        Random r = new Random(44);
        Sheet s = new Sheet();
        int rejected = 0;
        for (int i = 0; i < 3000; i++) {
            Addr at = new Addr(r.nextInt(6), r.nextInt(4));
            try { s.edit(at, randomRaw(r, 6, 4)); } catch (CycleException e) { rejected++; }
            assert s.values().equals(s.fromScratch()) : "edit " + i + " left a stale value";
        }
        int undone = 0;
        while (s.undo()) { undone++; assert s.values().equals(s.fromScratch()); }
        assert s.values().isEmpty() : "undoing everything gives an empty sheet";
        assert rejected > 0 && undone == 3000 - rejected;
        System.out.println("random: 3000 edits (" + rejected + " cycles rejected), after each one every value equals a from-scratch recompute; all undone: OK");
    }

    static void concurrentEdits() throws Exception {
        int THREADS = 8, EDITS = 400;
        Sheet shared = new Sheet();
        AtomicInteger accepted = new AtomicInteger(), rejected = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Throwable> failed = new ArrayList<>();
        try (SheetService service = new SheetService(shared)) {
            List<Thread> users = new ArrayList<>();
            for (int t = 0; t < THREADS; t++) {
                Random r = new Random(1000 + t);
                users.add(Thread.ofPlatform().start(() -> {
                    try {
                        go.await();
                        List<CompletableFuture<Value>> mine = new ArrayList<>();
                        for (int i = 0; i < EDITS; i++) mine.add(service.edit(new Addr(r.nextInt(5), r.nextInt(4)), randomRaw(r, 5, 4)));
                        for (CompletableFuture<Value> f : mine) {
                            try { f.join(); accepted.incrementAndGet(); }
                            catch (CompletionException e) {
                                if (e.getCause() instanceof CycleException) rejected.incrementAndGet(); else throw e;
                            }
                        }
                    } catch (Throwable e) { synchronized (failed) { failed.add(e); } }
                }));
            }
            go.countDown();
            for (Thread u : users) u.join(60_000);
            assert failed.isEmpty() : failed;
            assert accepted.get() + rejected.get() == THREADS * EDITS;
            List<Edit> log = service.log();
            assert log.size() == accepted.get() : "every accepted edit was applied exactly once";
            Map<Addr, Value> live = service.query(Sheet::values);
            assert live.equals(service.query(Sheet::fromScratch)) : "no stale value";
            Sheet replay = new Sheet();                                        // the same edits, one at a time
            for (Edit e : log) replay.edit(e.at(), e.after());
            assert replay.values().equals(live) : "the shared sheet equals a sequential replay of its log";
        }
        System.out.println("threads: " + THREADS + " users sent " + THREADS * EDITS + " edits through one writer; " + accepted
                + " applied, " + rejected + " cycles rejected; values equal a sequential replay and a from-scratch recompute: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        parsing();
        recalculation();
        errorsAndEmptyCells();
        cycles();
        observers();
        orderMatters();
        deleteRow();
        undoRedo();
        randomEditsAgree();
        concurrentEdits();
        System.out.println("Spreadsheet: OK");
    }
}
