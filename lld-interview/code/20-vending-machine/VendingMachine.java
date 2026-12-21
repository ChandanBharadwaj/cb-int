import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.LongSupplier;

/* Page 20 · Design a vending machine.
   One machine in memory: coins in, a product and change out.
   - Coin, rs()          money is whole paise in a long, never a double
   - Slot, Inventory     one slot per product position: code, product, price, count
   - CashBox             the coin tubes the machine pays change from
   - ChangeMaker         a strategy: GreedyChange (largest coin first) or
                         BoundedChange (fewest coins that the tubes really hold)
   - MachineState        the state pattern: Idle, HasMoney, Dispensing, OutOfService.
                         Each state answers every event; the default refuses it.
   - VendingMachine      the context. Every public method holds the machine's lock,
                         because the panel thread and a remote thread (price changes,
                         telemetry) share the inventory and the cash box.
   main() runs the flows (exact money, change, sold out, not enough credit, can't make
   change, timeout, last item, price change), every (state, event) pair, the greedy
   counter-examples, and a real-thread test of the invariants. */
public class VendingMachine {

    /* ================= money ================= */
    enum Coin {
        TEN(1000), FIVE(500), TWO(200), ONE(100);   // paise, largest first
        final int paise;
        Coin(int paise) { this.paise = paise; }
    }

    static String rs(long paise) {
        return paise % 100 == 0 ? "₹" + paise / 100 : String.format("₹%d.%02d", paise / 100, paise % 100);
    }

    static long value(Map<Coin, Integer> coins) {
        long v = 0;
        for (var e : coins.entrySet()) v += (long) e.getKey().paise * e.getValue();
        return v;
    }

    static long value(List<Coin> coins) {
        long v = 0;
        for (Coin c : coins) v += c.paise;
        return v;
    }

    /* ================= inventory ================= */
    static final class Slot {
        final String code, product;
        long price;                                   // paise
        int count;
        Slot(String code, String product, long price, int count) {
            this.code = code; this.product = product; this.price = price; this.count = count;
        }
    }

    static final class Inventory {
        private final Map<String, Slot> slots = new LinkedHashMap<>();
        void add(Slot s) { slots.put(s.code, s); }
        Slot get(String code) { return slots.get(code); }
        boolean allEmpty() { return slots.values().stream().allMatch(s -> s.count == 0); }
        int itemsLeft() { return slots.values().stream().mapToInt(s -> s.count).sum(); }
    }

    /* ================= cash box ================= */
    static final class CashBox {
        private final EnumMap<Coin, Integer> tubes = new EnumMap<>(Coin.class);
        CashBox(Map<Coin, Integer> start) {
            for (Coin c : Coin.values()) tubes.put(c, start.getOrDefault(c, 0));
        }
        void add(Coin c) { tubes.merge(c, 1, Integer::sum); }
        void take(Map<Coin, Integer> coins) {
            for (var e : coins.entrySet())
                if (tubes.get(e.getKey()) < e.getValue())
                    throw new IllegalStateException("tube " + e.getKey() + " would go negative");
            coins.forEach((c, n) -> tubes.merge(c, -n, Integer::sum));
        }
        Map<Coin, Integer> counts() { return new EnumMap<>(tubes); }
        long value() { return VendingMachine.value(tubes); }
    }

    /* ================= change-making ================= */
    interface ChangeMaker {
        /** The coins to pay back `amount`, using at most `available` of each; empty if impossible. */
        Optional<Map<Coin, Integer>> change(long amount, Map<Coin, Integer> available);
    }

    /** Largest coin first, as many as fit and as the tube holds. values: largest first. */
    static int[] greedy(long amount, int[] values, int[] counts) {
        int[] used = new int[values.length];
        for (int i = 0; i < values.length; i++) {
            used[i] = (int) Math.min(amount / values[i], counts[i]);
            amount -= (long) used[i] * values[i];
        }
        return amount == 0 ? used : null;
    }

    /** Fewest coins with limited counts (bounded coin change), or null if no mix works. */
    static int[] fewestCoins(long amount, int[] values, int[] counts) {
        int g = 0;
        for (int v : values) g = gcd(g, v);
        if (amount % g != 0) return null;
        int n = (int) (amount / g), INF = Integer.MAX_VALUE / 2;
        int[] best = new int[n + 1];                  // best[a] = fewest coins for a * g paise
        Arrays.fill(best, INF);
        best[0] = 0;
        int[][] take = new int[values.length][n + 1]; // how many of coin i the best mix for a uses
        for (int i = 0; i < values.length; i++) {
            int v = values[i] / g;
            for (int a = n; a >= 1; a--)              // downwards: best[a - k*v] still means "coins before i"
                for (int k = 1; k <= counts[i] && k * v <= a; k++)
                    if (best[a - k * v] + k < best[a]) { best[a] = best[a - k * v] + k; take[i][a] = k; }
        }
        if (best[n] >= INF) return null;
        int[] used = new int[values.length];
        for (int i = values.length - 1, a = n; i >= 0; i--) { used[i] = take[i][a]; a -= used[i] * (values[i] / g); }
        return used;
    }

    static int gcd(int a, int b) { return b == 0 ? a : gcd(b, a % b); }

    static final int[] VALUES = Arrays.stream(Coin.values()).mapToInt(c -> c.paise).toArray();

    static int[] countsOf(Map<Coin, Integer> m) {
        return Arrays.stream(Coin.values()).mapToInt(c -> m.getOrDefault(c, 0)).toArray();
    }

    static Optional<Map<Coin, Integer>> asCoins(int[] used) {
        if (used == null) return Optional.empty();
        Map<Coin, Integer> out = new EnumMap<>(Coin.class);
        for (Coin c : Coin.values()) if (used[c.ordinal()] > 0) out.put(c, used[c.ordinal()]);
        return Optional.of(out);
    }

    static final class GreedyChange implements ChangeMaker {
        public Optional<Map<Coin, Integer>> change(long amount, Map<Coin, Integer> available) {
            return asCoins(greedy(amount, VALUES, countsOf(available)));
        }
    }

    static final class BoundedChange implements ChangeMaker {
        public Optional<Map<Coin, Integer>> change(long amount, Map<Coin, Integer> available) {
            return asCoins(fewestCoins(amount, VALUES, countsOf(available)));
        }
    }

    /* ================= what the machine says, and what falls out of it ================= */
    record Reply(boolean ok, String text) {
        static Reply ok(String t) { return new Reply(true, t); }
        static Reply no(String t) { return new Reply(false, t); }
    }

    /** The coin return and the product bin: what the customer can take away. */
    static final class Tray {
        final List<Coin> coins = new ArrayList<>();
        final List<String> products = new ArrayList<>();
    }

    /* ================= the states ================= */
    sealed interface MachineState permits Idle, HasMoney, Dispensing, OutOfService {
        String name();
        default Reply insert(VendingMachine m, Coin c) {
            m.tray.coins.add(c);                      // a refused coin drops straight back
            return Reply.no("coin returned: machine is " + name());
        }
        default Reply select(VendingMachine m, String code) { return Reply.no("cannot select while " + name()); }
        default Reply cancel(VendingMachine m) { return Reply.no("nothing to cancel while " + name()); }
        default Reply dropped(VendingMachine m) { return Reply.no("no sale in progress while " + name()); }
        default Reply openService(VendingMachine m) { return Reply.no("cannot open the door while " + name()); }
        default Reply closeService(VendingMachine m) { return Reply.no("the door is not open while " + name()); }
    }

    record Idle() implements MachineState {
        public String name() { return "Idle"; }
        public Reply insert(VendingMachine m, Coin c) {
            m.escrow.add(c);
            m.touch();
            m.state = new HasMoney();
            return Reply.ok("credit " + rs(m.credit()));
        }
        public Reply openService(VendingMachine m) {
            m.state = new OutOfService("service");
            return Reply.ok("door open");
        }
    }

    record HasMoney() implements MachineState {
        public String name() { return "HasMoney"; }
        public Reply insert(VendingMachine m, Coin c) {
            m.escrow.add(c);
            m.touch();
            return Reply.ok("credit " + rs(m.credit()));
        }
        public Reply cancel(VendingMachine m) {
            m.refund();
            m.state = new Idle();
            return Reply.ok("cancelled: coins returned");
        }
        public Reply select(VendingMachine m, String code) {
            Slot s = m.inventory.get(code);
            if (s == null) return Reply.no("no slot " + code);
            if (s.count == 0) return Reply.no(code + " is sold out: pick another or cancel");
            long credit = m.credit();
            if (credit < s.price) return Reply.no("insert " + rs(s.price - credit) + " more");
            long due = credit - s.price;
            Map<Coin, Integer> pool = m.cash.counts();
            for (Coin c : m.escrow) pool.merge(c, 1, Integer::sum);   // inserted coins can go back as change
            Optional<Map<Coin, Integer>> change = m.changeMaker.change(due, pool);
            if (change.isEmpty()) {
                m.refund();
                m.state = new Idle();
                return Reply.no("cannot make " + rs(due) + " change: coins returned");
            }
            m.commitSale(s, change.get());
            m.state = new Dispensing(s.product);
            return Reply.ok(s.product + ", change " + rs(due));
        }
    }

    record Dispensing(String product) implements MachineState {   // data only this state has
        public String name() { return "Dispensing"; }
        public Reply dropped(VendingMachine m) {
            m.tray.products.add(product);
            m.state = m.inventory.allEmpty() ? new OutOfService("sold out") : new Idle();
            return Reply.ok(product + " dropped");
        }
    }

    record OutOfService(String reason) implements MachineState {
        public String name() { return "OutOfService"; }
        public Reply openService(VendingMachine m) {
            m.state = new OutOfService("service");
            return Reply.ok("door open");
        }
        public Reply closeService(VendingMachine m) {
            if (m.inventory.allEmpty()) return Reply.no("still sold out: restock first");
            m.state = new Idle();
            return Reply.ok("back in service");
        }
    }

    /* ================= the machine (the context) ================= */
    static final long TIMEOUT_MS = 30_000;

    final Inventory inventory = new Inventory();
    final CashBox cash;
    final ChangeMaker changeMaker;
    final Tray tray = new Tray();
    final List<Coin> escrow = new ArrayList<>();      // this customer's coins, not yet the machine's
    MachineState state = new Idle();
    private final LongSupplier clock;
    private final long startCash;
    private long lastTouch, loaded, sold, revenue, collected;

    VendingMachine(Map<Coin, Integer> tubes, ChangeMaker changeMaker, LongSupplier clock, Slot... slots) {
        this.cash = new CashBox(tubes);
        this.changeMaker = changeMaker;
        this.clock = clock;
        this.startCash = cash.value();
        for (Slot s : slots) { inventory.add(s); loaded += s.count; }
    }

    long credit() { return value(escrow); }
    void touch() { lastTouch = clock.getAsLong(); }
    void refund() { tray.coins.addAll(escrow); escrow.clear(); }

    void commitSale(Slot s, Map<Coin, Integer> change) {
        for (Coin c : escrow) cash.add(c);            // the customer's coins become the machine's
        escrow.clear();
        cash.take(change);
        change.forEach((c, n) -> { for (int i = 0; i < n; i++) tray.coins.add(c); });
        s.count--;
        sold++;
        revenue += s.price;
    }

    /* every entry point takes the same lock: state, inventory and cash box change together */
    public synchronized Reply insert(Coin c) { return state.insert(this, c); }
    public synchronized Reply select(String code) { return state.select(this, code); }
    public synchronized Reply cancel() { return state.cancel(this); }
    public synchronized Reply dropped() { return state.dropped(this); }
    public synchronized Reply openService() { return state.openService(this); }
    public synchronized Reply closeService() { return state.closeService(this); }
    public synchronized String stateName() { return state.name(); }

    /** Called by a timer every second or so. */
    public synchronized Reply checkTimeout() {
        if (!(state instanceof HasMoney) || clock.getAsLong() - lastTouch < TIMEOUT_MS) return Reply.no("no timeout");
        refund();
        state = new Idle();
        return Reply.ok("timed out: coins returned");
    }

    public synchronized Reply restock(String code, int n) {
        if (!(state instanceof OutOfService)) return Reply.no("open the door first");
        Slot s = inventory.get(code);
        if (s == null || n <= 0) return Reply.no("bad restock");
        s.count += n;
        loaded += n;
        return Reply.ok(code + " now " + s.count);
    }

    /** Takes coins out of the tubes, leaving `keep` of each for change. */
    public synchronized Map<Coin, Integer> collect(int keep) {
        Map<Coin, Integer> out = new EnumMap<>(Coin.class);
        if (!(state instanceof OutOfService)) return out;
        for (var e : cash.counts().entrySet()) if (e.getValue() > keep) out.put(e.getKey(), e.getValue() - keep);
        cash.take(out);
        collected += value(out);
        return out;
    }

    /** A remote price change: allowed in any state, used by the next select. */
    public synchronized Reply setPrice(String code, long paise) {
        Slot s = inventory.get(code);
        if (s == null || paise <= 0) return Reply.no("bad price");
        s.price = paise;
        return Reply.ok(code + " now " + rs(paise));
    }

    record Snapshot(String state, int itemsLeft, long loaded, long sold, long revenue,
                    long cash, long startCash, long collected, Map<Coin, Integer> tubes) {
        boolean consistent() {
            return itemsLeft + sold == loaded && cash + collected == startCash + revenue
                    && tubes.values().stream().allMatch(n -> n >= 0);
        }
    }

    /** What telemetry reports. Taken under the lock, so it never shows half a sale. */
    public synchronized Snapshot snapshot() {
        return new Snapshot(state.name(), inventory.itemsLeft(), loaded, sold, revenue,
                cash.value(), startCash, collected, cash.counts());
    }

    /* ================= checks ================= */
    static Map<Coin, Integer> tubes(int tens, int fives, int twos, int ones) {
        Map<Coin, Integer> m = new EnumMap<>(Coin.class);
        m.put(Coin.TEN, tens); m.put(Coin.FIVE, fives); m.put(Coin.TWO, twos); m.put(Coin.ONE, ones);
        return m;
    }

    static VendingMachine standard(Map<Coin, Integer> tubes, ChangeMaker cm, LongSupplier clock) {
        return new VendingMachine(tubes, cm, clock,
                new Slot("A1", "Cola", 1200, 5),
                new Slot("A2", "Chips", 2000, 1),
                new Slot("A3", "Water", 1000, 0));
    }

    static void flows() {
        long[] now = {0};
        VendingMachine m = standard(tubes(2, 2, 2, 2), new BoundedChange(), () -> now[0]);

        // 1. exact money: ₹10 + ₹2 for a ₹12 cola, no change
        assert m.insert(Coin.TEN).ok() && m.stateName().equals("HasMoney");
        assert m.insert(Coin.TWO).text().equals("credit ₹12");
        Reply r = m.select("A1");
        assert r.ok() && r.text().equals("Cola, change ₹0") && m.stateName().equals("Dispensing");
        assert !m.insert(Coin.FIVE).ok() && m.tray.coins.equals(List.of(Coin.FIVE));   // refused while the motor runs
        assert !m.cancel().ok();
        assert m.dropped().ok() && m.stateName().equals("Idle") && m.tray.products.equals(List.of("Cola"));
        m.tray.coins.clear();

        // 2. with change: ₹20 for ₹12 gives back ₹8 as 5 + 2 + 1
        m.insert(Coin.TEN); m.insert(Coin.TEN);
        assert m.select("A1").text().equals("Cola, change ₹8");
        assert m.tray.coins.equals(List.of(Coin.FIVE, Coin.TWO, Coin.ONE));
        m.dropped(); m.tray.coins.clear();

        // 3. sold out: the machine keeps the credit and lets the customer choose again or cancel
        m.insert(Coin.TEN); m.insert(Coin.FIVE);
        r = m.select("A3");
        assert !r.ok() && r.text().equals("A3 is sold out: pick another or cancel") && m.stateName().equals("HasMoney");
        assert m.cancel().ok() && m.tray.coins.equals(List.of(Coin.TEN, Coin.FIVE)) && m.stateName().equals("Idle");
        m.tray.coins.clear();

        // 4. not enough credit, and select with no money at all
        assert m.select("A1").text().equals("cannot select while Idle");
        m.insert(Coin.TEN);
        assert m.select("A2").text().equals("insert ₹10 more") && m.stateName().equals("HasMoney");
        assert m.select("Z9").text().equals("no slot Z9");

        // 5. timeout: 30 s with no action returns the coins
        now[0] += 29_000;
        assert !m.checkTimeout().ok();
        now[0] += 1_000;
        assert m.checkTimeout().ok() && m.stateName().equals("Idle") && m.tray.coins.equals(List.of(Coin.TEN));
        m.tray.coins.clear();

        // 6. the last bag of chips: after it the whole machine is not empty, so back to Idle
        m.insert(Coin.TEN); m.insert(Coin.TEN);
        assert m.select("A2").ok() && m.dropped().ok() && m.stateName().equals("Idle");
        assert m.inventory.get("A2").count == 0;

        // 7. a price change applies to the next sale
        assert m.setPrice("A1", 1500).ok();
        m.insert(Coin.TEN); m.insert(Coin.FIVE);
        assert m.select("A1").text().equals("Cola, change ₹0");
        m.dropped();
        assert m.snapshot().consistent();
        System.out.println("flows: exact, change 5+2+1, sold out kept credit, short credit, timeout, price change: OK");
    }

    static void cannotMakeChange() {
        // tubes hold one ₹5 and nothing smaller; ₹15 for a ₹12 cola needs ₹3 back
        VendingMachine m = standard(tubes(0, 1, 0, 0), new BoundedChange(), () -> 0);
        m.insert(Coin.TEN); m.insert(Coin.FIVE);
        Reply r = m.select("A1");
        assert !r.ok() && r.text().equals("cannot make ₹3 change: coins returned");
        assert m.stateName().equals("Idle") && m.tray.coins.equals(List.of(Coin.TEN, Coin.FIVE));
        assert m.inventory.get("A1").count == 5 && m.cash.value() == 500;   // nothing sold, nothing kept
        // exact money still works
        m.tray.coins.clear();
        m.insert(Coin.TEN); m.insert(Coin.TWO);
        assert m.select("A1").ok();

        // greedy fails with limited coins where a mix exists: ₹6 from {5 x1, 2 x3}
        Map<Coin, Integer> t = tubes(0, 1, 3, 0);
        assert new GreedyChange().change(600, t).isEmpty();
        assert new BoundedChange().change(600, t).get().equals(Map.of(Coin.TWO, 3));
        // ... so the same sale is refused by one strategy and made by the other: ₹20 for a ₹14 item
        for (boolean bounded : new boolean[] {false, true}) {
            VendingMachine g = new VendingMachine(tubes(0, 1, 3, 0), bounded ? new BoundedChange() : new GreedyChange(),
                    () -> 0, new Slot("B1", "Juice", 1400, 2));
            g.insert(Coin.TEN); g.insert(Coin.TEN);
            assert g.select("B1").ok() == bounded;
        }
        // the inserted coins count: ₹10 + ₹5 for ₹10 with empty tubes gives the ₹5 back
        VendingMachine e = standard(tubes(0, 0, 0, 0), new BoundedChange(), () -> 0);
        e.insert(Coin.TEN); e.insert(Coin.FIVE);
        assert e.select("A3").text().startsWith("A3 is sold out");
        e.setPrice("A1", 1000);
        assert e.select("A1").ok() && e.tray.coins.equals(List.of(Coin.FIVE));

        // a coin system where greedy is not optimal: 4, 3, 1 for 6
        int[] v = {4, 3, 1}, many = {9, 9, 9};
        assert Arrays.equals(greedy(6, v, many), new int[] {1, 0, 2});      // 4 + 1 + 1: three coins
        assert Arrays.equals(fewestCoins(6, v, many), new int[] {0, 2, 0}); // 3 + 3: two coins
        assert fewestCoins(7, new int[] {5}, new int[] {9}) == null;
        System.out.println("change: refund when impossible; greedy fails on {5x1, 2x3} for 6, bounded gives 2+2+2; 4-3-1 counter-example: OK");
    }

    static void soldOutAndService() {
        VendingMachine m = new VendingMachine(tubes(0, 2, 2, 2), new BoundedChange(), () -> 0,
                new Slot("A1", "Cola", 1200, 1));
        m.insert(Coin.TEN); m.insert(Coin.TWO);
        m.select("A1");
        assert m.dropped().ok() && m.stateName().equals("OutOfService");
        assert !m.insert(Coin.TEN).ok() && m.tray.coins.equals(List.of(Coin.TEN));
        assert m.closeService().text().equals("still sold out: restock first");
        assert m.restock("A1", 4).ok() && m.closeService().ok() && m.stateName().equals("Idle");
        // a restock is refused with the door closed, and a customer with money blocks service mode
        assert !m.restock("A1", 1).ok();
        m.insert(Coin.FIVE);
        assert !m.openService().ok();
        m.cancel();
        assert m.openService().ok();
        Map<Coin, Integer> took = m.collect(1);
        assert value(took) == 500 + 400 + 100;     // tubes were 1/2/3/2: one of each kind stays for change
        assert m.closeService().ok() && m.snapshot().consistent();
        System.out.println("sold out -> OutOfService, restock, collect: OK");
    }

    /** Every (state, event) pair: which ones the machine accepts. */
    static void everyPair() {
        String[] events = {"insert", "select", "cancel", "dropped", "open", "close"};
        Map<String, String> expected = Map.of(
                "Idle", "insert open",
                "HasMoney", "insert select cancel",
                "Dispensing", "dropped",
                "OutOfService", "open close");
        for (String st : expected.keySet()) {
            for (String ev : events) {
                VendingMachine m = new VendingMachine(tubes(5, 5, 5, 5), new BoundedChange(), () -> 0,
                        new Slot("A1", "Cola", 1200, 5));
                switch (st) {
                    case "HasMoney" -> { m.insert(Coin.TEN); m.insert(Coin.TWO); }
                    case "Dispensing" -> { m.insert(Coin.TEN); m.insert(Coin.TWO); m.select("A1"); }
                    case "OutOfService" -> m.openService();
                    default -> { }
                }
                assert m.stateName().equals(st);
                Reply r = switch (ev) {
                    case "insert" -> m.insert(Coin.TEN);
                    case "select" -> m.select("A1");
                    case "cancel" -> m.cancel();
                    case "dropped" -> m.dropped();
                    case "open" -> m.openService();
                    default -> m.closeService();
                };
                boolean want = List.of(expected.get(st).split(" ")).contains(ev);
                assert r.ok() == want : st + " + " + ev + " gave " + r;
            }
        }
        System.out.println("every pair: 4 states x 6 events match the table: OK");
    }

    /** Real threads: the panel buys while a remote thread changes the price and reads telemetry. */
    static void concurrency() throws InterruptedException {
        final int SALES = 3000;
        VendingMachine m = new VendingMachine(tubes(0, SALES, SALES, SALES), new BoundedChange(),
                System::currentTimeMillis, new Slot("A1", "Cola", 1200, SALES + 100));
        AtomicBoolean done = new AtomicBoolean();
        AtomicInteger snapshots = new AtomicInteger(), torn = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        List<Long> paidPrices = new ArrayList<>();
        Thread panel = new Thread(() -> {
            try { start.await(); } catch (InterruptedException e) { return; }
            for (int i = 0; i < SALES; i++) {
                m.insert(Coin.TEN); m.insert(Coin.TEN);
                Reply r = m.select("A1");
                if (!r.ok()) throw new AssertionError(r.text());
                long change = Long.parseLong(r.text().replaceAll(".*₹", "")) * 100;
                paidPrices.add(2000 - change);
                m.dropped();
            }
            done.set(true);
        });
        Thread remote = new Thread(() -> {
            try { start.await(); } catch (InterruptedException e) { return; }
            boolean high = false;
            while (!done.get()) {
                m.setPrice("A1", (high = !high) ? 1500 : 1200);
                Snapshot s = m.snapshot();
                snapshots.incrementAndGet();
                if (!s.consistent()) torn.incrementAndGet();
            }
        });
        panel.start(); remote.start();
        start.countDown();
        panel.join(); remote.join();

        Snapshot s = m.snapshot();
        long charged = paidPrices.stream().mapToLong(Long::longValue).sum();
        assert s.sold() == SALES && s.consistent() && torn.get() == 0 : "torn=" + torn;
        assert s.revenue() == charged;                                    // each sale paid the price it saw
        assert value(m.tray.coins) == (long) SALES * 2000 - charged;     // the rest came back as change
        assert paidPrices.stream().allMatch(p -> p == 1200 || p == 1500);
        System.out.println("threads: " + SALES + " sales during " + snapshots.get()
                + " price changes and snapshots; money and stock add up in every snapshot: OK");
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        cannotMakeChange();
        soldOutAndService();
        everyPair();
        concurrency();
        System.out.println("VendingMachine: OK");
    }
}
