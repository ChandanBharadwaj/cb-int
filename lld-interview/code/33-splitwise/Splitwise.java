import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/* Page 33 · Design Splitwise (expense sharing): friends record who paid for what, the app splits each bill,
   keeps balances, and suggests a short list of payments that settles everyone.
   - rs(), long paise       money is whole paise in a long, never a double. Rs 12.34 is 1234.
   - SplitStrategy          a strategy, one record per split type: EqualSplit, ExactSplit, PercentSplit, ShareSplit.
                            Each validates its own input and returns shares that add up to the total exactly.
                            byWeights() gives the leftover paise to the largest remainders, ties to the earlier name.
   - Expense                one immutable version of an expense: payer, amount, rule, the computed shares.
   - Entry, Ledger          the append-only ledger of a group: ExpenseRecorded, ExpenseReversed, PaymentRecorded.
                            An edit is a reversal plus a new version; a delete is a reversal. Nothing is overwritten.
   - BalanceSheet           a cache derived from the ledger: pairwise "a owes b" and each person's net balance.
   - Group                  members, the ledger, the balance sheet, and one lock (synchronized) that every change
                            to this group takes, so two expenses added at once never lose an update.
   - SplitService           the entry point: users, groups, overall balances across groups.
   - DebtSimplifier         net balances, then repeatedly the biggest creditor and the biggest debtor (two heaps).
                            fewestTransfers() is the exact minimum by brute force over subsets, for tests only.
   main() runs the split rules, the trip flows (add, settle, edit, delete, leave), group vs overall balances,
   simplification with a case where greedy is not minimal, and real-thread tests. Run: java -ea Splitwise.java */
public class Splitwise {

    /* ================= money ================= */
    /** Paise as rupees for people to read: 123456 -> "Rs 1234.56". Only for display. */
    static String rs(long paise) {
        long a = Math.abs(paise);
        return (paise < 0 ? "-" : "") + "Rs " + a / 100 + "." + (a % 100 < 10 ? "0" : "") + a % 100;
    }

    /** A business rule said no: bad split, not a member, leaving with a balance. The message says why. */
    static class Refused extends RuntimeException {
        Refused(String message) { super(message); }
    }
    static final class InvalidSplit extends Refused {
        InvalidSplit(String message) { super(message); }
    }

    /* ================= split rules (strategy) ================= */
    /** Turns a total into one share per participant. Shares are in paise and add up to the total exactly. */
    sealed interface SplitStrategy permits EqualSplit, ExactSplit, PercentSplit, ShareSplit {
        List<String> participants();
        LinkedHashMap<String, Long> shares(long total);
    }

    record EqualSplit(List<String> participants) implements SplitStrategy {
        EqualSplit { participants = checked(participants); }
        public LinkedHashMap<String, Long> shares(long total) {
            long[] ones = new long[participants.size()];
            Arrays.fill(ones, 1);
            return byWeights(total, participants, ones);   // every remainder is equal: the earlier names get +1 paisa
        }
    }

    /** Each person's amount in paise. They must add up to the total. */
    record ExactSplit(List<String> participants, List<Long> amounts) implements SplitStrategy {
        ExactSplit { participants = checked(participants); amounts = List.copyOf(amounts); sameSize(participants, amounts); }
        public LinkedHashMap<String, Long> shares(long total) {
            long sum = 0;
            for (long a : amounts) {
                if (a < 0) throw new InvalidSplit("an exact amount is negative");
                sum = Math.addExact(sum, a);
            }
            if (sum != total) throw new InvalidSplit("exact amounts add up to " + rs(sum) + ", not " + rs(total));
            LinkedHashMap<String, Long> out = new LinkedHashMap<>();
            for (int i = 0; i < participants.size(); i++) out.put(participants.get(i), amounts.get(i));
            return out;
        }
    }

    /** Percent in basis points (hundredths of a percent): 33.33% is 3333. They must add up to 10000 (100%). */
    record PercentSplit(List<String> participants, List<Integer> basisPoints) implements SplitStrategy {
        PercentSplit { participants = checked(participants); basisPoints = List.copyOf(basisPoints); sameSize(participants, basisPoints); }
        public LinkedHashMap<String, Long> shares(long total) {
            long sum = 0;
            for (int b : basisPoints) {
                if (b < 0) throw new InvalidSplit("a percent is negative");
                sum += b;
            }
            if (sum != 10_000) throw new InvalidSplit("percents add up to " + sum / 100 + "." + (sum % 100 < 10 ? "0" : "") + sum % 100 + "%, not 100%");
            return byWeights(total, participants, basisPoints.stream().mapToLong(Integer::longValue).toArray());
        }
    }

    /** Whole-number shares: "Asha 2, Ben 1" means Asha pays two thirds. */
    record ShareSplit(List<String> participants, List<Integer> weights) implements SplitStrategy {
        ShareSplit { participants = checked(participants); weights = List.copyOf(weights); sameSize(participants, weights); }
        public LinkedHashMap<String, Long> shares(long total) {
            long sum = 0;
            for (int w : weights) {
                if (w < 0) throw new InvalidSplit("a share is negative");
                sum += w;
            }
            if (sum == 0) throw new InvalidSplit("the shares add up to 0");
            return byWeights(total, participants, weights.stream().mapToLong(Integer::longValue).toArray());
        }
    }

    static List<String> checked(List<String> ids) {
        if (ids.isEmpty()) throw new InvalidSplit("a split needs at least one person");
        if (new HashSet<>(ids).size() != ids.size()) throw new InvalidSplit("a person is listed twice");
        return List.copyOf(ids);
    }
    static void sameSize(List<?> a, List<?> b) {
        if (a.size() != b.size()) throw new InvalidSplit("one value per person is needed");
    }

    /** Shares in proportion to the weights, in whole paise, adding up to total exactly.
        Everyone first gets floor(total * w / W). The paise left over (fewer than the number of people) go one
        each to the largest remainders; a tie goes to the person earlier in the list. Same input, same output. */
    static LinkedHashMap<String, Long> byWeights(long total, List<String> ids, long[] w) {
        int n = ids.size();
        long sumW = 0;
        for (long x : w) sumW += x;
        long[] share = new long[n], rem = new long[n];
        long given = 0;
        for (int i = 0; i < n; i++) {
            long p = Math.multiplyExact(total, w[i]);
            share[i] = p / sumW;
            rem[i] = p % sumW;
            given += share[i];
        }
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, Comparator.<Integer>comparingLong(i -> -rem[i]).thenComparingInt(i -> i));
        for (int k = 0; k < total - given; k++) share[order[k]]++;
        LinkedHashMap<String, Long> out = new LinkedHashMap<>();
        for (int i = 0; i < n; i++) out.put(ids.get(i), share[i]);
        return out;
    }

    /* ================= expenses, payments and the ledger ================= */
    /** "from owes to this much". A negative change is written as the opposite debt. */
    record Debt(String from, String to, long amount) {
        Debt reversed() { return new Debt(to, from, amount); }
    }

    /** One version of an expense. Never changed: an edit makes version + 1. */
    record Expense(long id, int version, String description, String paidBy, long amount,
                   SplitStrategy rule, Map<String, Long> shares) {
        /** Who owes the payer what. The payer's own share is not a debt. */
        List<Debt> debts() {
            List<Debt> out = new ArrayList<>();
            shares.forEach((user, share) -> { if (!user.equals(paidBy) && share > 0) out.add(new Debt(user, paidBy, share)); });
            return out;
        }
    }

    sealed interface Entry permits ExpenseRecorded, ExpenseReversed, PaymentRecorded {
        List<Debt> debts();   // what this entry changes in the balances
    }
    record ExpenseRecorded(Expense expense) implements Entry {
        public List<Debt> debts() { return expense.debts(); }
    }
    record ExpenseReversed(Expense expense, String why) implements Entry {
        public List<Debt> debts() { return expense.debts().stream().map(Debt::reversed).toList(); }
    }
    /** "from paid to": it cancels that much of what from owed to. */
    record PaymentRecorded(String from, String to, long amount) implements Entry {
        public List<Debt> debts() { return List.of(new Debt(to, from, amount)); }
    }

    /** Append-only. Entries are never edited or removed, so the history is the audit trail. */
    static final class Ledger {
        private final List<Entry> entries = new ArrayList<>();
        void append(Entry e) { entries.add(e); }
        List<Entry> entries() { return List.copyOf(entries); }
        int size() { return entries.size(); }
        /** Rebuild the balances from nothing. The cached sheet must always equal this. */
        BalanceSheet fold() {
            BalanceSheet b = new BalanceSheet();
            for (Entry e : entries) e.debts().forEach(b::apply);
            return b;
        }
    }

    /* ================= balances ================= */
    static final class BalanceSheet {
        private final Map<String, Long> net = new TreeMap<>();   // + is owed money, - owes money
        private final Map<String, Long> pair = new TreeMap<>();  // key "a|b" with a < b; + means a owes b

        void apply(Debt d) {
            net.merge(d.from(), -d.amount(), Long::sum);
            net.merge(d.to(), d.amount(), Long::sum);
            if (d.from().compareTo(d.to()) < 0) pair.merge(d.from() + "|" + d.to(), d.amount(), Long::sum);
            else pair.merge(d.to() + "|" + d.from(), -d.amount(), Long::sum);
        }
        long net(String user) { return net.getOrDefault(user, 0L); }
        /** How much a owes b; negative when b owes a. */
        long owes(String a, String b) {
            if (a.compareTo(b) < 0) return pair.getOrDefault(a + "|" + b, 0L);
            return -pair.getOrDefault(b + "|" + a, 0L);
        }
        Map<String, Long> nets() {
            Map<String, Long> out = new TreeMap<>();
            net.forEach((u, v) -> { if (v != 0) out.put(u, v); });
            return out;
        }
        /** Every non-zero pair as "who owes whom". */
        List<Debt> pairwise() {
            List<Debt> out = new ArrayList<>();
            pair.forEach((k, v) -> {
                String[] ab = k.split("\\|");
                if (v > 0) out.add(new Debt(ab[0], ab[1], v));
                else if (v < 0) out.add(new Debt(ab[1], ab[0], -v));
            });
            return out;
        }
        boolean settled(String user) { return pairwise().stream().noneMatch(d -> d.from().equals(user) || d.to().equals(user)); }
        long sumOfNets() { return net.values().stream().mapToLong(Long::longValue).sum(); }
        @Override public boolean equals(Object o) { return o instanceof BalanceSheet b && nets().equals(b.nets()) && pairwise().equals(b.pairwise()); }
        @Override public int hashCode() { return nets().hashCode(); }
    }

    /* ================= a group: one lock around every change ================= */
    static final class Group {
        final String id, name;
        private final Set<String> members = new LinkedHashSet<>();
        private final Map<Long, Expense> live = new HashMap<>();   // the latest version of each expense not deleted
        private final Ledger ledger = new Ledger();
        private final BalanceSheet balances = new BalanceSheet();   // a cache of ledger.fold()

        Group(String id, String name, List<String> members) { this.id = id; this.name = name; this.members.addAll(members); }

        /** Validate, then append to the ledger and update the cache, all under this group's lock. */
        synchronized Expense add(long id, String description, String paidBy, long amount, SplitStrategy rule) {
            Expense e = build(id, 1, description, paidBy, amount, rule);
            record(new ExpenseRecorded(e));
            live.put(id, e);
            return e;
        }

        /** An edit never changes the old version: it reverses it and records the new one. */
        synchronized Expense edit(long id, String description, String paidBy, long amount, SplitStrategy rule) {
            Expense old = live.get(id);
            if (old == null) throw new Refused("no expense " + id + " in " + name);
            Expense e = build(id, old.version() + 1, description, paidBy, amount, rule);   // validate before touching anything
            record(new ExpenseReversed(old, "edited to version " + e.version()));
            record(new ExpenseRecorded(e));
            live.put(id, e);
            return e;
        }

        synchronized void delete(long id) {
            Expense old = live.remove(id);
            if (old == null) throw new Refused("no expense " + id + " in " + name);
            record(new ExpenseReversed(old, "deleted"));
        }

        synchronized void settle(String from, String to, long amount) {
            if (amount <= 0) throw new Refused("a payment must be more than zero");
            if (from.equals(to)) throw new Refused("a person cannot pay themselves");
            member(from);
            member(to);
            record(new PaymentRecorded(from, to, amount));
        }

        /** Refused while the person owes or is owed anything in this group, even if their net is zero. */
        synchronized void leave(String user) {
            member(user);
            if (!balances.settled(user)) throw new Refused(user + " still has balances in " + name + ": settle up first");
            members.remove(user);
        }

        private Expense build(long id, int version, String description, String paidBy, long amount, SplitStrategy rule) {
            if (amount <= 0) throw new Refused("an expense must be more than zero");
            member(paidBy);
            rule.participants().forEach(this::member);
            Map<String, Long> shares = rule.shares(amount);   // throws InvalidSplit
            return new Expense(id, version, description, paidBy, amount, rule, Map.copyOf(shares));
        }
        private void member(String user) { if (!members.contains(user)) throw new Refused(user + " is not in " + name); }
        private void record(Entry e) {
            ledger.append(e);
            e.debts().forEach(balances::apply);
        }

        synchronized long net(String user) { return balances.net(user); }
        synchronized long owes(String a, String b) { return balances.owes(a, b); }
        synchronized Map<String, Long> nets() { return balances.nets(); }
        synchronized List<Debt> pairwise() { return balances.pairwise(); }
        synchronized boolean cacheMatchesLedger() { return balances.equals(ledger.fold()) && balances.sumOfNets() == 0; }
        synchronized int ledgerSize() { return ledger.size(); }
        synchronized List<Entry> entries() { return ledger.entries(); }
        synchronized Set<String> members() { return Set.copyOf(members); }
    }

    /* ================= the service ================= */
    static final class SplitService {
        private final Map<String, String> names = new ConcurrentHashMap<>();
        private final Map<String, Group> groups = new ConcurrentHashMap<>();
        private final AtomicLong ids = new AtomicLong();

        void addUser(String id, String name) { names.put(id, name); }
        Group createGroup(String id, String name, String... members) {
            for (String m : members) if (!names.containsKey(m)) throw new Refused("unknown user " + m);
            Group g = new Group(id, name, List.of(members));
            if (groups.putIfAbsent(id, g) != null) throw new Refused("group " + id + " exists");
            return g;
        }
        Group group(String id) {
            Group g = groups.get(id);
            if (g == null) throw new Refused("no group " + id);
            return g;
        }
        Expense addExpense(String groupId, String description, String paidBy, long amount, SplitStrategy rule) {
            return group(groupId).add(ids.incrementAndGet(), description, paidBy, amount, rule);
        }
        Expense editExpense(String groupId, long id, String description, String paidBy, long amount, SplitStrategy rule) {
            return group(groupId).edit(id, description, paidBy, amount, rule);
        }
        void deleteExpense(String groupId, long id) { group(groupId).delete(id); }
        void settleUp(String groupId, String from, String to, long amount) { group(groupId).settle(from, to, amount); }
        void leave(String groupId, String user) { group(groupId).leave(user); }

        /** A person's balance across every group: the sum of their group balances. */
        long overallNet(String user) { return groups.values().stream().mapToLong(g -> g.net(user)).sum(); }
        long overallOwes(String a, String b) { return groups.values().stream().mapToLong(g -> g.owes(a, b)).sum(); }
        List<Transfer> suggestPayments(String groupId) { return DebtSimplifier.simplify(group(groupId).nets()); }
    }

    /* ================= debt simplification ================= */
    record Transfer(String from, String to, long amount) {}
    record Bal(String user, long amount) {}

    static final class DebtSimplifier {
        static final Comparator<Bal> BIGGEST_FIRST = Comparator.comparingLong(Bal::amount).reversed().thenComparing(Bal::user);

        /** Greedy: the biggest debtor pays the biggest creditor as much as one of them needs, repeat.
            Each step settles at least one person, so n people with a balance need at most n - 1 payments. */
        static List<Transfer> simplify(Map<String, Long> net) {
            PriorityQueue<Bal> creditors = new PriorityQueue<>(BIGGEST_FIRST), debtors = new PriorityQueue<>(BIGGEST_FIRST);
            net.forEach((u, v) -> {
                if (v > 0) creditors.add(new Bal(u, v));
                else if (v < 0) debtors.add(new Bal(u, -v));
            });
            List<Transfer> out = new ArrayList<>();
            while (!creditors.isEmpty() && !debtors.isEmpty()) {
                Bal c = creditors.poll(), d = debtors.poll();
                long m = Math.min(c.amount(), d.amount());
                out.add(new Transfer(d.user(), c.user(), m));
                if (c.amount() > m) creditors.add(new Bal(c.user(), c.amount() - m));
                if (d.amount() > m) debtors.add(new Bal(d.user(), d.amount() - m));
            }
            return out;
        }

        /** The true minimum, for tests: n people minus the most groups the balances split into that each sum to 0.
            It tries every subset (2^n of them), so it is for a dozen people at most. */
        static int fewestTransfers(Map<String, Long> net) {
            long[] v = net.values().stream().mapToLong(Long::longValue).filter(x -> x != 0).toArray();
            int n = v.length, full = (1 << n) - 1;
            long[] sum = new long[full + 1];
            int[] groups = new int[full + 1];
            for (int m = 1; m <= full; m++) {
                int low = Integer.numberOfTrailingZeros(m);
                sum[m] = sum[m & (m - 1)] + v[low];
                for (int i = 0; i < n; i++) if ((m >> i & 1) == 1) groups[m] = Math.max(groups[m], groups[m ^ (1 << i)]);
                if (sum[m] == 0) groups[m]++;
            }
            return n - groups[full];
        }
    }

    /* ================= checks ================= */
    static Map<String, Long> m(Object... kv) {
        Map<String, Long> out = new TreeMap<>();
        for (int i = 0; i < kv.length; i += 2) out.put((String) kv[i], ((Number) kv[i + 1]).longValue());
        return out;
    }
    static String show(Map<String, Long> net) {
        List<String> out = new ArrayList<>();
        net.forEach((u, v) -> out.add(u + " " + (v > 0 ? "+" : "") + rs(v)));
        return String.join(", ", out);
    }
    static boolean refused(Runnable r, String part) {
        try { r.run(); return false; } catch (Refused e) { return e.getMessage().contains(part); }
    }
    static Map<String, Long> settleAll(Map<String, Long> net, List<Transfer> ts) {
        Map<String, Long> left = new TreeMap<>(net);
        for (Transfer t : ts) { left.merge(t.from(), t.amount(), Long::sum); left.merge(t.to(), -t.amount(), Long::sum); }
        left.values().removeIf(x -> x == 0);
        return left;
    }

    static void splits() {
        List<String> abc = List.of("asha", "ben", "chen");
        assert new EqualSplit(abc).shares(10_000).equals(m("asha", 3334, "ben", 3333, "chen", 3333));        // Rs 100 / 3
        assert new EqualSplit(List.of("chen", "ben", "asha")).shares(10_000).get("chen") == 3334;            // list order decides
        assert new EqualSplit(abc).shares(10_001).equals(m("asha", 3334, "ben", 3334, "chen", 3333));
        assert new PercentSplit(abc, List.of(3333, 3333, 3334)).shares(1_000).equals(m("asha", 333, "ben", 333, "chen", 334));
        assert new ShareSplit(abc, List.of(1, 2, 3)).shares(1_000).equals(m("asha", 167, "ben", 333, "chen", 500));
        assert new ExactSplit(abc, List.of(5_000L, 3_000L, 2_000L)).shares(10_000).get("ben") == 3_000;
        for (long total : new long[] {1, 2, 99, 10_000, 123_457}) {
            SplitStrategy[] rules = { new EqualSplit(abc), new PercentSplit(abc, List.of(3333, 3333, 3334)), new ShareSplit(abc, List.of(1, 2, 3)) };
            for (SplitStrategy r : rules) assert r.shares(total).values().stream().mapToLong(Long::longValue).sum() == total;
        }
        assert refused(() -> new ExactSplit(abc, List.of(5_000L, 3_000L, 1_000L)).shares(10_000), "add up to Rs 90.00, not Rs 100.00");
        assert refused(() -> new PercentSplit(abc, List.of(3000, 3000, 3000)).shares(10_000), "90.00%, not 100%");
        assert refused(() -> new ShareSplit(abc, List.of(0, 0, 0)).shares(10_000), "add up to 0");
        assert refused(() -> new EqualSplit(List.of("asha", "asha")), "listed twice");
        double each = Math.round(100.0 / 3 * 100) / 100.0;   // what a double-based app would store: 33.33
        assert each * 3 != 100.0 && Math.round(each * 3 * 100) == 9_999;   // one paisa has gone
        assert 0.1 + 0.2 != 0.3;
        System.out.println("splits: Rs 100 / 3 = 33.34 + 33.33 + 33.33; percent and shares by largest remainder; "
            + "exact, percent and empty shares refused; doubles lose a paisa: OK");
    }

    static SplitService trip() {
        SplitService s = new SplitService();
        for (String[] u : new String[][] {{"asha", "Asha"}, {"ben", "Ben"}, {"chen", "Chen"}, {"dev", "Dev"}}) s.addUser(u[0], u[1]);
        s.createGroup("goa", "Goa trip", "asha", "ben", "chen", "dev");
        return s;
    }

    static void flows() {
        SplitService s = trip();
        List<String> all = List.of("asha", "ben", "chen", "dev");
        Expense hotel = s.addExpense("goa", "Hotel", "asha", 600_000, new EqualSplit(all));          // Rs 6000, 1500 each
        s.addExpense("goa", "Dinner", "ben", 240_000, new ShareSplit(all, List.of(1, 1, 1, 1)));     // Rs 2400, 600 each
        s.addExpense("goa", "Scuba", "chen", 300_000, new ExactSplit(List.of("chen", "dev"), List.of(100_000L, 200_000L)));
        Group g = s.group("goa");
        assert g.nets().equals(m("asha", 390_000, "ben", 30_000, "chen", -10_000, "dev", -410_000)) : g.nets();
        assert g.owes("ben", "asha") == 90_000 && g.owes("asha", "ben") == -90_000;   // 1500 one way, 600 the other
        assert g.owes("dev", "chen") == 200_000 && g.cacheMatchesLedger();
        System.out.println("flows: 3 expenses (equal, shares, exact) -> nets " + show(g.nets()) + "; pairwise and net agree: OK");

        // settle up: Dev pays Asha Rs 1500
        s.settleUp("goa", "dev", "asha", 150_000);
        assert g.owes("dev", "asha") == 0 && g.net("dev") == -260_000 && g.cacheMatchesLedger();
        assert refused(() -> s.settleUp("goa", "dev", "asha", 0), "more than zero");

        // edit: the hotel was Rs 6400. Reversal + new version; the old version is still in the ledger
        int before = g.ledgerSize();
        Expense hotel2 = s.editExpense("goa", hotel.id(), "Hotel", "asha", 640_000, new EqualSplit(all));
        assert hotel2.version() == 2 && g.ledgerSize() == before + 2;
        assert g.net("asha") == 240_000 + 30_000 && g.cacheMatchesLedger();   // +6400 - 1600 instead of +6000 - 1500
        assert refused(() -> s.editExpense("goa", hotel.id(), "Hotel", "asha", 640_000,
                new PercentSplit(all, List.of(2500, 2500, 2500, 2000))), "95.00%");   // a bad edit changes nothing
        assert g.ledgerSize() == before + 2;

        // delete the dinner: one reversal
        long dinnerId = hotel.id() + 1;
        s.deleteExpense("goa", dinnerId);
        assert g.net("ben") == -160_000 && g.cacheMatchesLedger();
        assert refused(() -> s.deleteExpense("goa", dinnerId), "no expense");

        // rules on who may take part
        assert refused(() -> s.addExpense("goa", "Gift", "esha", 1_000, new EqualSplit(all)), "esha is not in Goa trip");
        assert refused(() -> s.addExpense("goa", "Nothing", "asha", 0, new EqualSplit(all)), "more than zero");
        System.out.println("flows: settle up, edit as reversal + version 2, delete as reversal; cache == fold(ledger): OK");

        // leaving: refused with a balance, also when the net is zero but pairs are not
        assert refused(() -> s.leave("goa", "dev"), "settle up first");
        SplitService t = trip();
        t.addExpense("goa", "Taxi", "asha", 2_000, new ExactSplit(List.of("ben"), List.of(2_000L)));   // ben owes asha 20
        t.addExpense("goa", "Chai", "ben", 2_000, new ExactSplit(List.of("chen"), List.of(2_000L)));   // chen owes ben 20
        assert t.group("goa").net("ben") == 0;
        assert refused(() -> t.leave("goa", "ben"), "settle up first");                                 // net 0, pairs not
        t.settleUp("goa", "ben", "asha", 2_000);
        t.settleUp("goa", "chen", "ben", 2_000);
        t.leave("goa", "ben");
        assert !t.group("goa").members().contains("ben");
        assert refused(() -> t.addExpense("goa", "Lunch", "ben", 100, new EqualSplit(List.of("ben"))), "not in");
        System.out.println("leave: refused while owing, and while net is 0 but pairwise is not; allowed after settling: OK");
    }

    static void groupsVsOverall() {
        SplitService s = trip();
        s.createGroup("flat", "Flat 4B", "asha", "ben");
        s.addExpense("goa", "Hotel", "asha", 400_000, new EqualSplit(List.of("asha", "ben", "chen", "dev")));   // ben owes asha 1000
        s.addExpense("flat", "Rent", "ben", 3_000_000, new EqualSplit(List.of("asha", "ben")));                  // asha owes ben 15000
        assert s.group("goa").owes("ben", "asha") == 100_000;
        assert s.group("flat").owes("asha", "ben") == 1_500_000;
        assert s.overallOwes("asha", "ben") == 1_400_000;                     // the two groups net out overall
        assert s.overallNet("asha") == 300_000 - 1_500_000;
        System.out.println("groups: Goa says Ben owes Asha Rs 1000, Flat says Asha owes Ben Rs 15000; overall Asha owes Ben "
            + rs(s.overallOwes("asha", "ben")) + ": OK");
    }

    static void simplification() {
        // a case where greedy is not the minimum
        Map<String, Long> net = m("asha", -9_000, "ben", -8_000, "chen", 2_000, "dev", 7_000, "esha", 8_000);
        List<Transfer> g = DebtSimplifier.simplify(net);
        assert settleAll(net, g).isEmpty();
        assert g.size() == 4 && DebtSimplifier.fewestTransfers(net) == 3;   // ben->esha 80, asha->dev 70, asha->chen 20
        assert g.get(0).equals(new Transfer("asha", "esha", 8_000));

        // a trip: many pairwise debts, few payments after simplifying
        SplitService s = trip();
        List<String> all = List.of("asha", "ben", "chen", "dev");
        s.addExpense("goa", "Hotel", "asha", 600_000, new EqualSplit(all));
        s.addExpense("goa", "Dinner", "ben", 200_000, new EqualSplit(all));
        s.addExpense("goa", "Taxi", "chen", 90_000, new EqualSplit(List.of("asha", "chen", "dev")));
        s.addExpense("goa", "Scuba", "dev", 400_000, new EqualSplit(List.of("ben", "dev")));
        Group goa = s.group("goa");
        List<Transfer> pay = s.suggestPayments("goa");
        assert settleAll(goa.nets(), pay).isEmpty();
        assert pay.size() <= goa.nets().size() - 1 && pay.size() < goa.pairwise().size();

        // random groups: greedy always settles everyone, never more than n - 1 payments, never fewer than the minimum
        Random r = new Random(33);
        int worse = 0;
        for (int t = 0; t < 3_000; t++) {
            int n = 2 + r.nextInt(7);
            Map<String, Long> b = new TreeMap<>();
            long sum = 0;
            for (int i = 0; i < n - 1; i++) { long v = (r.nextInt(11) - 5) * 1_000L; b.put("u" + i, v); sum += v; }
            b.put("u" + (n - 1), -sum);
            List<Transfer> ts = DebtSimplifier.simplify(b);
            int best = DebtSimplifier.fewestTransfers(b);
            long nonZero = b.values().stream().filter(x -> x != 0).count();
            assert settleAll(b, ts).isEmpty() && ts.size() <= Math.max(0, nonZero - 1) && ts.size() >= best;
            if (ts.size() > best) worse++;
        }
        System.out.println("simplify: greedy 4 payments vs minimum 3 on {-90,-80,+20,+70,+80}; trip: " + goa.pairwise().size()
            + " pairwise debts -> " + pay.size() + " payments; 3000 random groups, greedy above the minimum in " + worse + ": OK");
    }

    /** Threads add expenses to one group at once. Every update must survive. */
    static void concurrency() throws InterruptedException {
        SplitService s = trip();
        List<String> all = List.of("asha", "ben", "chen", "dev");
        Group g = s.group("goa");
        int threads = 8, each = 2_000;
        CountDownLatch go = new CountDownLatch(1);
        List<Map<String, Long>> expected = new ArrayList<>();
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            Map<String, Long> mine = new HashMap<>();
            expected.add(mine);
            Random r = new Random(t);
            ts.add(new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < each; i++) {
                    String payer = all.get(r.nextInt(4));
                    long amount = 100 + r.nextInt(100_000);
                    Expense e = s.addExpense("goa", "e", payer, amount, new EqualSplit(all));
                    mine.merge(payer, amount, Long::sum);
                    e.shares().forEach((u, sh) -> mine.merge(u, -sh, Long::sum));
                }
            }));
        }
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        Map<String, Long> want = new TreeMap<>();
        expected.forEach(mp -> mp.forEach((u, v) -> want.merge(u, v, Long::sum)));
        want.values().removeIf(v -> v == 0);
        assert g.ledgerSize() == threads * each;
        assert g.nets().equals(want) && g.cacheMatchesLedger();
        System.out.println("threads: 8 threads added 16000 expenses to one group: every net matches, nets sum to 0, cache == ledger: OK");

        // nobody leaves owing money: one thread keeps trying to leave while others add expenses that include dev
        SplitService s2 = trip();
        AtomicBoolean left = new AtomicBoolean();
        AtomicLong refusedAdds = new AtomicLong();
        CountDownLatch go2 = new CountDownLatch(1);
        Thread leaver = new Thread(() -> {
            try { go2.await(); } catch (InterruptedException e) { return; }
            for (int i = 0; i < 200_000 && !left.get(); i++) {
                try {
                    Group g2 = s2.group("goa");
                    long owe = g2.owes("dev", "asha");
                    if (owe > 0) s2.settleUp("goa", "dev", "asha", owe);
                    else if (owe < 0) s2.settleUp("goa", "asha", "dev", -owe);
                    s2.leave("goa", "dev");
                    left.set(true);
                } catch (Refused e) { /* a new expense arrived in between: try again */ }
            }
        });
        Thread adder = new Thread(() -> {
            try { go2.await(); } catch (InterruptedException e) { return; }
            for (int i = 0; i < 20_000; i++) {
                try { s2.addExpense("goa", "e", i % 2 == 0 ? "asha" : "dev", 200, new EqualSplit(List.of("asha", "dev"))); }
                catch (Refused e) { refusedAdds.incrementAndGet(); }
            }
        });
        leaver.start(); adder.start(); go2.countDown(); leaver.join(); adder.join();
        Group g2 = s2.group("goa");
        assert !left.get() || (!g2.members().contains("dev") && g2.owes("dev", "asha") == 0 && g2.net("dev") == 0);
        assert g2.cacheMatchesLedger();
        System.out.println("threads: leave raced 20000 adds; dev " + (left.get() ? "left, and only with a zero balance" : "never got a settled moment")
            + "; nobody left owing: OK");
    }

    /** For comparison only: the same work on a plain array with no lock loses updates. Not asserted. */
    static long brokenForComparison() throws InterruptedException {
        long[] net = new long[4];
        int threads = 8, each = 200_000;
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            ts.add(new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < each; i++) {
                    int payer = i & 3;
                    for (int u = 0; u < 4; u++) {
                        long read = net[u];                                // read ...
                        net[u] = read + (u == payer ? 400 : 0) - 100;     // ... then write: another thread's write in between is lost
                    }
                }
            }));
        }
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        return Arrays.stream(net).sum();   // 0 if no update was lost
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        splits();
        flows();
        groupsVsOverall();
        simplification();
        concurrency();
        long drift = brokenForComparison();
        System.out.println("for comparison: no lock, 8 threads -> nets sum to " + drift + " paise instead of 0 (varies run to run)");
        System.out.println("Splitwise: OK");
    }
}
