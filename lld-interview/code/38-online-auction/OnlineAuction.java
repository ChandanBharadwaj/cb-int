import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;

/* Page 38 · Design an online auction: sellers list items, bidders bid until an end time, the highest bid
   that meets the reserve wins, and everyone who cares is told what happened.
   - Item, User ids, Bid       a Bid is an immutable record: sequence number, bidder, amount, hidden max, time.
   - Status, NEXT               the auction lifecycle as a table: DRAFT -> SCHEDULED -> OPEN -> CLOSED ->
                                SOLD | UNSOLD, SOLD -> PAID | UNSOLD, SCHEDULED | OPEN -> CANCELLED.
                                Every other move is refused.
   - BidRule (a list of rules)  open and before the end time, not the seller, not banned, at least the minimum
                                (current price + an increment from an example table), funds (optional).
   - IncrementRule              the EXAMPLE increment table: the step grows with the price.
   - BiddingStrategy            Manual (the bid is the price) or Proxy (automatic bidding: the bidder gives a
                                hidden maximum and the system bids the least needed to keep them in front).
   - Auction                    one lock per auction. Rules, the new bid, the sequence number, the soft-close
                                extension and the close all happen under that lock, so two bids can never both
                                "win" and no bid is accepted after the close.
   - AuctionService             publish, placeBid, cancel, tick (the timer: open, ending soon, close, payment
                                deadline), pay, paymentFailed (an EXAMPLE second-chance policy), watch.
   - AuctionListener            observers. Events are collected under the lock and sent after it is released.
   - CasAuction, SingleWriter   two other fixes for the bid race: compare-and-set on one immutable "top"
                                reference, and one thread that applies every bid of an auction in turn.
   Times are seconds, amounts are whole rupees in a long. Every number (increments, the 2-minute soft close,
   2 days to pay) is an example, not any site's real value.
   main() runs the flows, the edge cases, and real-thread tests: many bidders on one auction, bids racing the
   close, proxy bids from many threads, the compare-and-set and single-writer versions, and listeners called
   outside the lock. */
public class OnlineAuction {

    // ---- example values ----
    static final long SNIPE_WINDOW = 120;          // soft close: a bid in the last 2 minutes moves the end to bid time + 2 minutes
    static final long ENDING_SOON = 600;           // "ending soon" goes out 10 minutes before the end
    static final long PAY_WITHIN = 2 * 24 * 3600;  // the winner has 2 days to pay

    // ================= values =================
    record Item(String id, String title, String sellerId) {}

    /** One accepted bid. Immutable: a bid is a fact about the past; a new price is a new Bid. */
    record Bid(long seq, String bidderId, long amount, long max, long at, boolean auto) {
        @Override public String toString() { return bidderId + " " + rs(amount) + (auto ? " (auto)" : ""); }
    }

    record Result(boolean ok, String reason, long seq) {
        static Result yes(String why, long seq) { return new Result(true, why, seq); }
        static Result no(String why) { return new Result(false, why, -1); }
    }

    record Event(String kind, String auctionId, String userId, String text) {}

    interface AuctionListener { void on(Event e); }

    enum Role { SELLER, BIDDER, SYSTEM, ADMIN }

    static String rs(long r) { return "Rs " + String.format("%,d", r); }

    // ================= the lifecycle =================
    enum Status { DRAFT, SCHEDULED, OPEN, CLOSED, SOLD, UNSOLD, PAID, CANCELLED }

    static final Map<Status, Set<Status>> NEXT = Map.of(
            Status.DRAFT, EnumSet.of(Status.SCHEDULED),
            Status.SCHEDULED, EnumSet.of(Status.OPEN, Status.CANCELLED),
            Status.OPEN, EnumSet.of(Status.CLOSED, Status.CANCELLED),
            Status.CLOSED, EnumSet.of(Status.SOLD, Status.UNSOLD),
            Status.SOLD, EnumSet.of(Status.PAID, Status.UNSOLD),
            Status.UNSOLD, EnumSet.noneOf(Status.class),
            Status.PAID, EnumSet.noneOf(Status.class),
            Status.CANCELLED, EnumSet.noneOf(Status.class));

    static boolean legal(Status from, Status to) { return NEXT.get(from).contains(to); }

    // ================= increments and bidding strategies =================
    interface IncrementRule { long step(long price); }

    /** EXAMPLE increment table: below Rs 1,000 the next bid must be Rs 50 more; up to Rs 4,999, Rs 100; up to
        Rs 19,999, Rs 250; above that, Rs 500. Real sites publish their own tables. */
    static final IncrementRule TIERED = p -> p < 1_000 ? 50 : p < 5_000 ? 100 : p < 20_000 ? 250 : 500;

    interface BiddingStrategy {
        /** The least this bidder may offer now. */
        long minimum(Auction a, String bidderId);
        /** Called under the auction's lock after every rule passed. Returns the public bids to record, in order. */
        List<Bid> place(Auction a, String bidderId, long amount, long now, LongSupplier seq);
    }

    /** A plain auction: the bid is the new price. */
    static final class Manual implements BiddingStrategy {
        public long minimum(Auction a, String bidderId) {
            return a.leader == null ? a.startPrice : a.price + a.inc.step(a.price);
        }
        public List<Bid> place(Auction a, String bidderId, long amount, long now, LongSupplier seq) {
            Bid b = new Bid(seq.getAsLong(), bidderId, amount, amount, now, false);
            a.price = amount;
            a.leader = bidderId;
            a.maxOf.merge(bidderId, amount, Math::max);
            return List.of(b);
        }
    }

    /** Automatic (proxy) bidding: each bidder gives a hidden maximum; the system bids for the leader only as much
        as needed to stay in front: one increment above the best rival's maximum, never above the leader's own.
        A tie on the maximum goes to the bidder who reached it first. */
    static final class Proxy implements BiddingStrategy {
        public long minimum(Auction a, String bidderId) {
            if (a.leader == null) return a.startPrice;
            if (a.leader.equals(bidderId)) return a.maxOf.get(bidderId) + 1;   // the leader may only raise the max
            return a.price + a.inc.step(a.price);
        }
        public List<Bid> place(Auction a, String x, long max, long now, LongSupplier seq) {
            List<Bid> out = new ArrayList<>();
            if (a.leader == null) {                                    // the first bid opens at the starting price
                a.leader = x;
                a.maxOf.put(x, max);
                a.price = a.startPrice;
                out.add(new Bid(seq.getAsLong(), x, a.price, max, now, false));
            } else if (a.leader.equals(x)) {                           // the leader raises the hidden max: no public bid
                a.maxOf.put(x, max);
            } else {
                long lm = a.maxOf.get(a.leader);
                a.maxOf.merge(x, max, Math::max);
                if (max > lm) {                                        // x takes the lead
                    if (lm > a.price) out.add(new Bid(seq.getAsLong(), a.leader, lm, lm, now, true));
                    a.price = Math.min(max, lm + a.inc.step(lm));
                    a.leader = x;
                    out.add(new Bid(seq.getAsLong(), x, a.price, max, now, true));
                } else {                                               // the leader's max covers it
                    out.add(new Bid(seq.getAsLong(), x, max, max, now, false));
                    long p = Math.min(lm, max + a.inc.step(max));
                    if (p > max) out.add(new Bid(seq.getAsLong(), a.leader, p, lm, now, true));
                    a.price = p;                                       // p == max is a tie: the earlier max keeps the lead
                }
            }
            long lead = a.maxOf.get(a.leader);
            if (lead >= a.reserve && a.price < a.reserve) {            // a max that meets the reserve lifts the price to it
                a.price = a.reserve;
                out.add(new Bid(seq.getAsLong(), a.leader, a.price, lead, now, true));
            }
            return out;
        }
    }

    // ================= the bid rules (a chain: the first failure stops it) =================
    record BidRequest(Auction a, String bidderId, long amount, long now) {}

    interface BidRule { String check(BidRequest r); }        // null = passes, else the reason

    interface Funds { boolean canHold(String userId, long amount); }

    static List<BidRule> rules(Set<String> banned, Funds funds) {
        return List.of(
                r -> r.a().status != Status.OPEN ? "the auction is " + r.a().status
                        : r.now() >= r.a().endAt ? "the auction has ended" : null,
                r -> r.bidderId().equals(r.a().item.sellerId()) ? "a seller cannot bid on their own item" : null,
                r -> banned.contains(r.bidderId()) ? r.bidderId() + " is banned from bidding" : null,
                r -> {
                    long min = r.a().bidding.minimum(r.a(), r.bidderId());
                    return r.amount() < min ? "the bid must be at least " + rs(min) : null;
                },
                r -> funds.canHold(r.bidderId(), r.amount()) ? null : "not enough funds to hold " + rs(r.amount()));
    }

    // ================= the auction =================
    static final class Auction {
        final String id;
        final Item item;
        final long startPrice, reserve, startAt;
        final BiddingStrategy bidding;
        final IncrementRule inc;
        final boolean softClose;
        final ReentrantLock lock = new ReentrantLock();      // one lock per auction: bids on different auctions never wait
        final Set<String> watchers = ConcurrentHashMap.newKeySet();
        // guarded by lock
        Status status = Status.DRAFT;
        long endAt, price, closeSeq = -1, payBy;
        String leader, winner;
        long salePrice;
        boolean endingSoonSent;
        final List<Bid> bids = new ArrayList<>();             // accepted bids in sequence order, append-only
        final Map<String, Long> maxOf = new HashMap<>();       // each bidder's highest max (the bid itself when manual)
        final Set<String> failedPayers = new HashSet<>();
        final List<String> history = new ArrayList<>();

        Auction(String id, Item item, long startPrice, long reserve, long startAt, long endAt,
                BiddingStrategy bidding, IncrementRule inc, boolean softClose) {
            this.id = id; this.item = item; this.startPrice = startPrice; this.reserve = reserve;
            this.startAt = startAt; this.endAt = endAt; this.bidding = bidding; this.inc = inc; this.softClose = softClose;
            history.add(status.name());
        }

        void move(Status to) {
            if (!legal(status, to)) throw new IllegalStateException(status + " -> " + to + " is not allowed");
            status = to;
            history.add(to.name());
        }
    }

    // ================= the service =================
    static final class AuctionService {
        final Map<String, Auction> auctions = new ConcurrentHashMap<>();
        final Set<String> banned = ConcurrentHashMap.newKeySet();
        final List<AuctionListener> listeners = new CopyOnWriteArrayList<>();
        final AtomicLong seq = new AtomicLong();
        final List<BidRule> rules;
        boolean secondChance = true;                           // EXAMPLE policy: offer the item to the runner-up

        AuctionService() { this((u, amt) -> true); }
        AuctionService(Funds funds) { rules = OnlineAuction.rules(banned, funds); }

        Auction create(String id, Item item, long start, long reserve, long startAt, long endAt, BiddingStrategy b, boolean soft) {
            Auction a = new Auction(id, item, start, reserve, startAt, endAt, b, TIERED, soft);
            auctions.put(id, a);
            return a;
        }

        void watch(String userId, String auctionId) { auctions.get(auctionId).watchers.add(userId); }

        /** Observers are called here, after the lock is released: a slow email never holds up the next bid. */
        void publish(List<Event> events) { for (Event e : events) for (AuctionListener l : listeners) l.on(e); }

        Result publishListing(String auctionId, String who) {
            Auction a = auctions.get(auctionId);
            a.lock.lock();
            try {
                if (!who.equals(a.item.sellerId())) return Result.no("only the seller can publish");
                if (a.status != Status.DRAFT) return Result.no("only a draft can be published");
                if (a.endAt <= a.startAt) return Result.no("the end must be after the start");
                a.move(Status.SCHEDULED);
                return Result.yes("scheduled", -1);
            } finally { a.lock.unlock(); }
        }

        /** Rules, the new bid, its sequence number and the soft-close extension: one step under the auction's lock. */
        Result placeBid(String auctionId, String bidderId, long amount, long now) {
            Auction a = auctions.get(auctionId);
            if (a == null) return Result.no("no such auction");
            List<Event> events = new ArrayList<>();
            Result r;
            a.lock.lock();
            try {
                BidRequest req = new BidRequest(a, bidderId, amount, now);
                for (BidRule rule : rules) {
                    String why = rule.check(req);
                    if (why != null) return Result.no(why);
                }
                String before = a.leader;
                long first = seq.incrementAndGet();
                boolean[] used = { false };
                List<Bid> placed = a.bidding.place(a, bidderId, amount, now,
                        () -> { if (!used[0]) { used[0] = true; return first; } return seq.incrementAndGet(); });
                a.bids.addAll(placed);
                if (a.softClose && a.endAt - now < SNIPE_WINDOW) {      // anti-sniping: a late bid moves the end
                    a.endAt = now + SNIPE_WINDOW;
                    events.add(new Event("EXTENDED", a.id, null, "now ends at t=" + a.endAt));
                }
                if (before != null && !before.equals(a.leader))
                    events.add(new Event("OUTBID", a.id, before, "you were outbid: " + rs(a.price)));
                if (!bidderId.equals(a.leader))                          // proxy: the leader's max beat this bid at once
                    events.add(new Event("OUTBID", a.id, bidderId, "outbid at once by an automatic bid: " + rs(a.price)));
                r = Result.yes(bidderId.equals(a.leader) ? "you are the highest bidder at " + rs(a.price)
                        : "accepted, but another bidder's maximum is higher", first);
            } finally { a.lock.unlock(); }
            publish(events);                                             // after the change is committed
            return r;
        }

        /** Seller: SCHEDULED or OPEN with no bids yet (EXAMPLE rule). Admin: SCHEDULED or OPEN at any time. */
        Result cancel(String auctionId, String who, Role role) {
            Auction a = auctions.get(auctionId);
            List<Event> events = new ArrayList<>();
            a.lock.lock();
            try {
                if (a.status != Status.SCHEDULED && a.status != Status.OPEN) return Result.no("cannot cancel when " + a.status);
                if (role == Role.SELLER) {
                    if (!who.equals(a.item.sellerId())) return Result.no("not your auction");
                    if (!a.bids.isEmpty()) return Result.no("the seller cannot cancel after the first bid");
                } else if (role != Role.ADMIN) return Result.no(role + " cannot cancel");
                a.move(Status.CANCELLED);
                for (String u : a.maxOf.keySet()) events.add(new Event("CANCELLED", a.id, u, "the auction was cancelled"));
            } finally { a.lock.unlock(); }
            publish(events);
            return Result.yes("cancelled", -1);
        }

        /** The timer: opens auctions, sends "ending soon", closes at the end time, handles missed payments. */
        void tick(long now) {
            for (Auction a : auctions.values()) {
                List<Event> events = new ArrayList<>();
                a.lock.lock();
                try {
                    if (a.status == Status.SCHEDULED && now >= a.startAt) a.move(Status.OPEN);
                    if (a.status == Status.OPEN && !a.endingSoonSent && a.endAt - now <= ENDING_SOON && now < a.endAt) {
                        a.endingSoonSent = true;
                        Set<String> to = new HashSet<>(a.watchers);
                        to.addAll(a.maxOf.keySet());
                        for (String u : to) events.add(new Event("ENDING_SOON", a.id, u, "ends at t=" + a.endAt));
                    }
                    if (a.status == Status.OPEN && now >= a.endAt) closeLocked(a, now, events);   // re-checks the end: it may have moved
                    if (a.status == Status.SOLD && now > a.payBy) failPaymentLocked(a, now, events);
                } finally { a.lock.unlock(); }
                publish(events);
            }
        }

        /** Close and settle in one locked step: a bid either got the lock first (and has a smaller sequence
            number than the close) or finds the auction CLOSED. */
        private void closeLocked(Auction a, long now, List<Event> events) {
            a.closeSeq = seq.incrementAndGet();
            a.move(Status.CLOSED);
            if (a.leader != null && a.price >= a.reserve) {
                a.move(Status.SOLD);
                a.winner = a.leader;
                a.salePrice = a.price;
                a.payBy = now + PAY_WITHIN;
                events.add(new Event("WON", a.id, a.winner, "you won at " + rs(a.price)));
                events.add(new Event("SOLD", a.id, a.item.sellerId(), "sold to " + a.winner + " at " + rs(a.price)));
            } else {
                a.move(Status.UNSOLD);
                events.add(new Event("UNSOLD", a.id, a.item.sellerId(), a.leader == null ? "no bids" : "reserve not met"));
            }
            Set<String> to = new HashSet<>(a.watchers);
            to.addAll(a.maxOf.keySet());
            to.remove(a.winner);
            for (String u : to) events.add(new Event("ENDED", a.id, u, "the auction ended"));
        }

        Result pay(String auctionId, String who) {
            Auction a = auctions.get(auctionId);
            a.lock.lock();
            try {
                if (a.status != Status.SOLD) return Result.no("nothing to pay when " + a.status);
                if (!who.equals(a.winner)) return Result.no(who + " is not the winner");
                a.move(Status.PAID);
                return Result.yes("paid " + rs(a.salePrice), -1);
            } finally { a.lock.unlock(); }
        }

        Result paymentFailed(String auctionId, long now) {
            Auction a = auctions.get(auctionId);
            List<Event> events = new ArrayList<>();
            a.lock.lock();
            try {
                if (a.status != Status.SOLD) return Result.no("no payment is due when " + a.status);
                failPaymentLocked(a, now, events);
            } finally { a.lock.unlock(); }
            publish(events);
            return Result.yes(a.status == Status.SOLD ? "offered to " + a.winner : "unsold", -1);
        }

        /** EXAMPLE second-chance policy: offer the item to the best other bidder at their own highest bid, if it
            meets the reserve; otherwise the auction ends UNSOLD. The status stays SOLD while the winner changes. */
        private void failPaymentLocked(Auction a, long now, List<Event> events) {
            a.failedPayers.add(a.winner);
            Bid next = null;
            if (secondChance)
                for (Bid b : a.bids)
                    if (!a.failedPayers.contains(b.bidderId()) && b.amount() >= a.reserve
                            && (next == null || b.amount() > next.amount())) next = b;   // strictly greater: earlier wins a tie
            if (next == null) {
                a.move(Status.UNSOLD);
                events.add(new Event("UNSOLD", a.id, a.item.sellerId(), "the winner did not pay"));
            } else {
                a.winner = next.bidderId();
                a.salePrice = next.amount();
                a.payBy = now + PAY_WITHIN;
                events.add(new Event("SECOND_CHANCE", a.id, a.winner, "offered at your bid of " + rs(a.salePrice)));
            }
        }
    }

    /** Keeps every message per user, as a notification service would deliver them. */
    static final class Inbox implements AuctionListener {
        final Map<String, Queue<String>> byUser = new ConcurrentHashMap<>();
        public void on(Event e) {
            if (e.userId() != null) byUser.computeIfAbsent(e.userId(), u -> new ConcurrentLinkedQueue<>()).add(e.kind());
        }
        List<String> of(String u) { return new ArrayList<>(byUser.getOrDefault(u, new ConcurrentLinkedQueue<>())); }
    }

    // ================= two other fixes for the bid race =================
    /** Fix 2: compare-and-set. The highest bid is one immutable record behind an AtomicReference; a bid builds the
        next record and swaps it in only if nobody changed it since it was read. Closing swaps in a CLOSED record,
        so a bid after the close finds it and is refused. Manual bidding only. */
    static final class CasAuction {
        record Top(long amount, String bidderId, long seq, boolean closed) {}
        final AtomicReference<Top> top = new AtomicReference<>(new Top(0, null, 0, false));
        final AtomicLong seq;
        final long start;
        CasAuction(long start, AtomicLong seq) { this.start = start; this.seq = seq; }

        Result bid(String bidderId, long amount) {
            while (true) {
                Top cur = top.get();
                if (cur.closed()) return Result.no("the auction has ended");
                long min = cur.bidderId() == null ? start : cur.amount() + TIERED.step(cur.amount());
                if (amount < min) return Result.no("the bid must be at least " + rs(min));
                Top next = new Top(amount, bidderId, seq.incrementAndGet(), false);
                if (top.compareAndSet(cur, next)) return Result.yes("highest", next.seq());
                // someone else changed the top since we read it: read again and re-check
            }
        }

        long close() {
            while (true) {
                Top cur = top.get();
                if (cur.closed()) return cur.seq();
                Top done = new Top(cur.amount(), cur.bidderId(), seq.incrementAndGet(), true);
                if (top.compareAndSet(cur, done)) return done.seq();
            }
        }
    }

    /** Fix 3: a single writer. Every bid for an auction goes into one queue and one thread applies them in turn,
        so no two bids on the same auction ever run at the same time. Callers wait on a Future. */
    static final class SingleWriter implements AutoCloseable {
        final ExecutorService one = Executors.newSingleThreadExecutor();
        final AuctionService svc;
        SingleWriter(AuctionService svc) { this.svc = svc; }
        Future<Result> bid(String auctionId, String bidderId, long amount, long now) {
            return one.submit(() -> svc.placeBid(auctionId, bidderId, amount, now));
        }
        public void close() throws InterruptedException { one.shutdown(); one.awaitTermination(10, TimeUnit.SECONDS); }
    }

    // ================= demo and checks =================
    static AuctionService fresh(Inbox inbox) {
        AuctionService s = new AuctionService();
        if (inbox != null) s.listeners.add(inbox);
        return s;
    }

    static Auction openAuction(AuctionService s, String id, long start, long reserve, long end, BiddingStrategy b, boolean soft) {
        Auction a = s.create(id, new Item("i-" + id, "Old camera", "sara"), start, reserve, 0, end, b, soft);
        assert s.publishListing(id, "sara").ok();
        s.tick(0);
        assert a.status == Status.OPEN;
        return a;
    }

    static void flows() {
        // ---- happy path: bids, refusals, outbid notices, close, payment ----
        Inbox inbox = new Inbox();
        AuctionService s = fresh(inbox);
        Auction a = s.create("a1", new Item("cam", "Old camera", "sara"), 1_000, 1_100, 100, 10_000, new Manual(), false);
        assert !s.publishListing("a1", "asha").ok();                       // only the seller
        assert s.placeBid("a1", "asha", 1_000, 50).reason().equals("the auction is DRAFT");
        assert s.publishListing("a1", "sara").ok();
        s.tick(99);
        assert a.status == Status.SCHEDULED;
        s.tick(100);
        assert a.status == Status.OPEN;
        s.watch("wes", "a1");
        assert s.placeBid("a1", "asha", 900, 200).reason().equals("the bid must be at least Rs 1,000");
        assert s.placeBid("a1", "asha", 1_000, 200).ok();
        assert s.placeBid("a1", "ben", 1_050, 300).reason().equals("the bid must be at least Rs 1,100");
        assert s.placeBid("a1", "ben", 1_100, 300).ok();
        assert s.placeBid("a1", "sara", 5_000, 310).reason().equals("a seller cannot bid on their own item");
        s.banned.add("bob");
        assert s.placeBid("a1", "bob", 5_000, 320).reason().equals("bob is banned from bidding");
        assert s.placeBid("a1", "asha", 1_200, 400).ok();
        assert a.price == 1_200 && a.leader.equals("asha");
        assert inbox.of("asha").equals(List.of("OUTBID")) && inbox.of("ben").equals(List.of("OUTBID"));
        s.tick(9_400);                                                     // 10 minutes before the end
        assert inbox.of("wes").equals(List.of("ENDING_SOON")) && inbox.of("ben").contains("ENDING_SOON");
        s.tick(9_500);                                                     // sent once only
        assert inbox.of("wes").size() == 1;
        assert s.placeBid("a1", "ben", 1_300, 10_000).reason().equals("the auction has ended");   // timer not run yet
        s.tick(10_000);
        assert a.status == Status.SOLD && a.winner.equals("asha") && a.salePrice == 1_200;
        assert inbox.of("asha").contains("WON") && inbox.of("sara").equals(List.of("SOLD")) && inbox.of("wes").contains("ENDED");
        assert s.placeBid("a1", "ben", 1_300, 10_001).reason().equals("the auction is SOLD");
        assert !s.pay("a1", "ben").ok();
        assert s.pay("a1", "asha").ok() && a.status == Status.PAID;
        assert a.history.equals(List.of("DRAFT", "SCHEDULED", "OPEN", "CLOSED", "SOLD", "PAID"));
        System.out.println("happy path: " + a.bids + ", ben's Rs 1,050 refused (minimum Rs 1,100), seller and banned bidder refused, "
                + "late bid refused before the timer ran, " + String.join(" -> ", a.history) + ": OK");

        // ---- reserve not met, no bids ----
        Auction b = openAuction(s, "a2", 1_000, 2_000, 500, new Manual(), false);
        assert s.placeBid("a2", "asha", 1_500, 10).ok();
        s.tick(500);
        assert b.status == Status.UNSOLD && b.winner == null;
        Auction c = openAuction(s, "a3", 1_000, 0, 500, new Manual(), false);
        s.tick(500);
        assert c.status == Status.UNSOLD;
        System.out.println("reserve: highest Rs 1,500 under a Rs 2,000 reserve -> UNSOLD; no bids -> UNSOLD: OK");

        // ---- cancel rules ----
        Auction d = openAuction(s, "a4", 1_000, 0, 500, new Manual(), false);
        assert s.placeBid("a4", "asha", 1_000, 10).ok();
        assert s.cancel("a4", "sara", Role.SELLER).reason().equals("the seller cannot cancel after the first bid");
        assert !s.cancel("a4", "asha", Role.BIDDER).ok();
        int before = inbox.of("asha").size();
        assert s.cancel("a4", "root", Role.ADMIN).ok() && d.status == Status.CANCELLED;
        assert inbox.of("asha").size() == before + 1;
        Auction e = openAuction(s, "a5", 1_000, 0, 500, new Manual(), false);
        assert s.cancel("a5", "sara", Role.SELLER).ok() && e.status == Status.CANCELLED;
        assert !s.cancel("a5", "root", Role.ADMIN).ok();
        System.out.println("cancel: seller refused after the first bid, admin allowed; seller allowed before any bid: OK");

        // ---- anti-sniping soft close vs hard close ----
        Auction soft = openAuction(s, "a6", 1_000, 0, 1_000, new Manual(), true);
        assert s.placeBid("a6", "asha", 1_000, 500).ok() && soft.endAt == 1_000;   // early: no change
        assert s.placeBid("a6", "ben", 1_100, 970).ok() && soft.endAt == 1_090;    // 30 s before the end: +2 min from the bid
        s.tick(1_000);
        assert soft.status == Status.OPEN;                                            // the timer re-checks the end
        assert s.placeBid("a6", "asha", 1_200, 1_080).ok() && soft.endAt == 1_200;
        s.tick(1_200);
        assert soft.status == Status.SOLD && soft.winner.equals("asha");
        Auction hard = openAuction(s, "a7", 1_000, 0, 1_000, new Manual(), false);
        assert s.placeBid("a7", "asha", 1_000, 999).ok() && hard.endAt == 1_000;
        assert !s.placeBid("a7", "ben", 1_100, 1_000).ok();
        System.out.println("soft close: bids at t=970 and t=1080 move the end 1000 -> 1090 -> 1200, the tick at 1000 does not close; "
                + "hard close: a bid at the end time is refused: OK");

        // ---- payment failure: second chance, then unsold ----
        Inbox in2 = new Inbox();
        AuctionService s2 = fresh(in2);
        Auction p = openAuction(s2, "p1", 1_000, 1_000, 500, new Manual(), false);
        assert s2.placeBid("p1", "asha", 1_000, 10).ok();
        assert s2.placeBid("p1", "ben", 1_100, 20).ok();
        assert s2.placeBid("p1", "chen", 1_200, 30).ok();
        s2.tick(500);
        assert p.winner.equals("chen");
        assert s2.paymentFailed("p1", 600).ok() && p.status == Status.SOLD && p.winner.equals("ben") && p.salePrice == 1_100;
        assert in2.of("ben").contains("SECOND_CHANCE");
        s2.tick(600 + PAY_WITHIN + 1);                                      // ben misses the deadline too
        assert p.winner.equals("asha") && p.salePrice == 1_000;
        assert s2.paymentFailed("p1", 700 + PAY_WITHIN).ok() && p.status == Status.UNSOLD;
        assert p.history.equals(List.of("DRAFT", "SCHEDULED", "OPEN", "CLOSED", "SOLD", "UNSOLD"));
        System.out.println("payment: chen fails -> offered to ben at Rs 1,100; ben misses the deadline -> asha at Rs 1,000; "
                + "asha fails -> UNSOLD: OK");

        // ---- funds check (optional rule) ----
        AuctionService s3 = new AuctionService((u, amt) -> !u.equals("poor") || amt <= 1_000);
        openAuction(s3, "f1", 1_000, 0, 500, new Manual(), false);
        assert s3.placeBid("f1", "poor", 1_000, 10).ok();
        assert s3.placeBid("f1", "poor", 1_100, 20).reason().equals("not enough funds to hold Rs 1,100");
        System.out.println("funds: a bid the wallet cannot hold is refused: OK");
    }

    static void proxy() {
        Inbox inbox = new Inbox();
        AuctionService s = fresh(inbox);
        Auction a = openAuction(s, "x1", 1_000, 1_000, 500, new Proxy(), false);
        assert s.placeBid("x1", "asha", 1_500, 10).ok();
        assert a.price == 1_000 && a.leader.equals("asha");
        Result r = s.placeBid("x1", "ben", 1_250, 20);
        assert r.ok() && !r.reason().startsWith("you are");
        assert a.price == 1_350 && a.leader.equals("asha");
        assert inbox.of("ben").equals(List.of("OUTBID")) && inbox.of("asha").isEmpty();
        assert s.placeBid("x1", "ben", 1_600, 30).ok();
        assert a.price == 1_600 && a.leader.equals("ben") && inbox.of("asha").equals(List.of("OUTBID"));
        assert s.placeBid("x1", "chen", 1_650, 40).reason().equals("the bid must be at least Rs 1,700");
        assert s.placeBid("x1", "ben", 1_600, 50).reason().equals("the bid must be at least Rs 1,601");
        assert a.bids.toString().equals("[asha Rs 1,000, ben Rs 1,250, asha Rs 1,350 (auto), asha Rs 1,500 (auto), ben Rs 1,600 (auto)]");
        System.out.println("proxy: " + a.bids + ": OK");

        Auction t = openAuction(s, "x2", 1_000, 0, 500, new Proxy(), false);
        assert s.placeBid("x2", "asha", 1_500, 10).ok();
        assert s.placeBid("x2", "ben", 1_500, 20).ok();
        assert t.price == 1_500 && t.leader.equals("asha");
        System.out.println("proxy tie: both max Rs 1,500 -> asha keeps the lead at Rs 1,500 (her max came first): OK");

        Auction rv = openAuction(s, "x3", 1_000, 1_400, 500, new Proxy(), false);
        assert s.placeBid("x3", "asha", 2_000, 10).ok();
        assert rv.price == 1_400;
        assert s.placeBid("x3", "asha", 2_500, 20).ok() && rv.price == 1_400;   // raising your own max changes nothing public
        s.tick(500);
        assert rv.status == Status.SOLD && rv.salePrice == 1_400;
        System.out.println("proxy reserve: a lone max of Rs 2,000 with a Rs 1,400 reserve -> price Rs 1,400, sold: OK");
    }

    static void rulesAndTable() {
        int illegal = 0;
        for (Status f : Status.values())
            for (Status t : Status.values()) {
                Auction a = new Auction("t", new Item("i", "x", "s"), 1, 0, 0, 1, new Manual(), TIERED, false);
                a.status = f;
                boolean threw = false;
                try { a.move(t); } catch (IllegalStateException e) { threw = true; }
                assert threw == !legal(f, t);
                if (threw) illegal++;
            }
        assert illegal == 55;
        assert TIERED.step(999) == 50 && TIERED.step(1_000) == 100 && TIERED.step(5_000) == 250 && TIERED.step(20_000) == 500;
        System.out.println("rules: 55 illegal (from, to) pairs refused; increments 999 -> +50, 1000 -> +100, 5000 -> +250, 20000 -> +500: OK");
    }

    /** Starts the tasks together and waits for all of them. */
    static void runAll(List<Runnable> tasks) throws InterruptedException {
        CyclicBarrier go = new CyclicBarrier(tasks.size());
        List<Thread> ts = new ArrayList<>();
        for (Runnable t : tasks) ts.add(new Thread(() -> {
            try { go.await(); } catch (Exception e) { throw new RuntimeException(e); }
            t.run();
        }));
        ts.forEach(Thread::start);
        for (Thread t : ts) t.join();
    }

    record Accepted(long seq, String bidderId, long amount) {}

    /** Accepted bids, ordered by sequence number, must have strictly rising amounts; the final price is the largest. */
    static void checkManual(List<Accepted> acc, long price, String leader) {
        List<Accepted> sorted = new ArrayList<>(acc);
        sorted.sort(Comparator.comparingLong(Accepted::seq));
        for (int i = 1; i < sorted.size(); i++) assert sorted.get(i).amount() > sorted.get(i - 1).amount() : "out of order";
        Accepted best = sorted.get(sorted.size() - 1);
        assert best.amount() == price && best.bidderId().equals(leader);
        assert acc.stream().mapToLong(Accepted::amount).max().getAsLong() == price;
    }

    static void concurrency() throws Exception {
        // ---- many bidders, one auction, per-auction lock ----
        AuctionService s = fresh(null);
        Auction a = openAuction(s, "hot", 1_000, 0, 1_000_000, new Manual(), false);
        List<Accepted> acc = Collections.synchronizedList(new ArrayList<>());
        int threads = 16, per = 400;
        List<Runnable> tasks = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            String who = "u" + t;
            Random rnd = new Random(t);
            tasks.add(() -> {
                for (int i = 0; i < per; i++) {
                    long amt;
                    a.lock.lock();
                    try { amt = (a.leader == null ? 1_000 : a.price + TIERED.step(a.price)) + rnd.nextInt(3) * 50; } finally { a.lock.unlock(); }
                    if (rnd.nextInt(4) == 0) amt -= 100;                    // some bids are stale on purpose
                    Result r = s.placeBid("hot", who, amt, 10);
                    if (r.ok()) acc.add(new Accepted(r.seq(), who, amt));
                }
            });
        }
        runAll(tasks);
        checkManual(acc, a.price, a.leader);
        assert acc.size() == a.bids.size();
        System.out.println("threads: " + threads + " x " + per + " bids on one auction with a lock: " + acc.size()
                + " accepted, rising in sequence order, final price " + rs(a.price) + " = the largest accepted: OK");

        // ---- bids racing the close ----
        int rounds = 200, lateAccepted = 0, total = 0;
        for (int round = 0; round < rounds; round++) {
            AuctionService s2 = fresh(null);
            Auction b = openAuction(s2, "c", 1_000, 0, 100, new Manual(), false);
            List<Accepted> got = Collections.synchronizedList(new ArrayList<>());
            AtomicBoolean closed = new AtomicBoolean();
            List<Runnable> bidders = new ArrayList<>();
            for (int t = 0; t < 4; t++) {
                String who = "b" + t;
                bidders.add(() -> {
                    for (int i = 0; i < 60; i++) {
                        long amt;
                        b.lock.lock();
                        try { amt = b.leader == null ? 1_000 : b.price + TIERED.step(b.price); } finally { b.lock.unlock(); }
                        boolean wasClosed = closed.get();
                        Result r = s2.placeBid("c", who, amt, 99);
                        if (r.ok()) { got.add(new Accepted(r.seq(), who, amt)); assert !wasClosed : "accepted after close"; }
                    }
                });
            }
            bidders.add(() -> { Thread.yield(); s2.tick(100); closed.set(true); });
            runAll(bidders);
            assert b.status == Status.SOLD || b.status == Status.UNSOLD;
            for (Accepted x : got) { total++; if (x.seq() > b.closeSeq) lateAccepted++; }
            if (!got.isEmpty()) checkManual(got, b.price, b.leader);
        }
        assert lateAccepted == 0;
        System.out.println("threads: " + rounds + " rounds of 4 bidders racing the close: " + total
                + " bids accepted, every one with a sequence number before the close: OK");

        // ---- proxy bids from many threads ----
        for (int round = 0; round < 50; round++) {
            AuctionService s3 = fresh(null);
            Auction p = openAuction(s3, "px", 1_000, 0, 1_000_000, new Proxy(), false);
            Map<String, long[]> best = new ConcurrentHashMap<>();         // bidder -> { max, seq when that max was set }
            List<Runnable> ps = new ArrayList<>();
            for (int t = 0; t < 8; t++) {
                String who = "p" + t;
                Random rnd = new Random(round * 100 + t);
                ps.add(() -> {
                    for (int i = 0; i < 30; i++) {
                        long m = 1_000 + rnd.nextInt(80) * 50;
                        Result r = s3.placeBid("px", who, m, 10);
                        if (r.ok()) best.merge(who, new long[] { m, r.seq() }, (o, n) -> n[0] > o[0] ? n : o);
                    }
                });
            }
            runAll(ps);
            List<Map.Entry<String, long[]>> es = new ArrayList<>(best.entrySet());
            es.sort((x, y) -> x.getValue()[0] != y.getValue()[0] ? Long.compare(y.getValue()[0], x.getValue()[0])
                    : Long.compare(x.getValue()[1], y.getValue()[1]));
            long top = es.get(0).getValue()[0];
            assert p.leader.equals(es.get(0).getKey()) : "leader";
            if (es.size() == 1) assert p.price == 1_000;
            else {                                                     // the leader pays at least the best rival's max,
                long rival = es.get(1).getValue()[0];                  // and at most one increment above it
                assert rival <= p.price && p.price <= Math.min(top, rival + TIERED.step(rival)) : "price " + p.price;
            }
            for (int i = 1; i < p.bids.size(); i++) assert p.bids.get(i).amount() >= p.bids.get(i - 1).amount();
        }
        System.out.println("threads: 50 rounds x 8 proxy bidders: leader = highest max (earliest on a tie), "
                + "best rival's max <= price <= min(top max, rival's max + increment): OK");

        // ---- compare-and-set version ----
        AtomicLong seq = new AtomicLong();
        CasAuction cas = new CasAuction(1_000, seq);
        List<Accepted> cacc = Collections.synchronizedList(new ArrayList<>());
        AtomicBoolean casClosed = new AtomicBoolean();
        AtomicLong closeSeq = new AtomicLong(Long.MAX_VALUE);
        List<Runnable> ct = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            String who = "c" + t;
            ct.add(() -> {
                for (int i = 0; i < 2_000; i++) {
                    CasAuction.Top cur = cas.top.get();
                    long amt = cur.bidderId() == null ? 1_000 : cur.amount() + TIERED.step(cur.amount());
                    boolean wasClosed = casClosed.get();
                    Result r = cas.bid(who, amt);
                    if (r.ok()) { cacc.add(new Accepted(r.seq(), who, amt)); assert !wasClosed; }
                }
            });
        }
        ct.add(() -> { try { Thread.sleep(5); } catch (InterruptedException e) { } closeSeq.set(cas.close()); casClosed.set(true); });
        runAll(ct);
        CasAuction.Top end = cas.top.get();
        checkManual(cacc, end.amount(), end.bidderId());
        for (Accepted x : cacc) assert x.seq() < closeSeq.get();
        System.out.println("threads: compare-and-set, 8 x 2,000 bids and a close: " + cacc.size()
                + " accepted, rising, all before the close: OK");

        // ---- single-writer version ----
        AuctionService s4 = fresh(null);
        Auction w = openAuction(s4, "sw", 1_000, 0, 1_000_000, new Manual(), false);
        List<Accepted> wacc = Collections.synchronizedList(new ArrayList<>());
        try (SingleWriter writer = new SingleWriter(s4)) {
            List<Runnable> wt = new ArrayList<>();
            for (int t = 0; t < 8; t++) {
                String who = "w" + t;
                Random rnd = new Random(t);
                wt.add(() -> {
                    try {
                        for (int i = 0; i < 300; i++) {
                            long amt = 1_000 + i * 400L + rnd.nextInt(8) * 50;   // rising, and racing the other threads
                            Result r = writer.bid("sw", who, amt, 10).get();
                            if (r.ok()) wacc.add(new Accepted(r.seq(), who, amt));
                        }
                    } catch (Exception e) { throw new RuntimeException(e); }
                });
            }
            runAll(wt);
        }
        checkManual(wacc, w.price, w.leader);
        System.out.println("threads: single writer, 8 x 300 bids through one queue: " + wacc.size() + " accepted, rising: OK");

        // ---- observers run after the lock is released ----
        AuctionService s5 = fresh(null);
        Auction o = openAuction(s5, "ob", 1_000, 0, 1_000_000, new Manual(), false);
        AtomicBoolean heldDuringNotify = new AtomicBoolean();
        AtomicLong notices = new AtomicLong();
        s5.listeners.add(e -> { if (o.lock.isLocked()) { if (o.lock.isHeldByCurrentThread()) heldDuringNotify.set(true); } notices.incrementAndGet(); });
        List<Runnable> ot = new ArrayList<>();
        for (int t = 0; t < 4; t++) {
            String who = "o" + t;
            ot.add(() -> {
                for (int i = 0; i < 300; i++) {
                    long amt;
                    o.lock.lock();
                    try { amt = o.leader == null ? 1_000 : o.price + TIERED.step(o.price); } finally { o.lock.unlock(); }
                    s5.placeBid("ob", who, amt, 10);
                }
            });
        }
        runAll(ot);
        assert !heldDuringNotify.get() && notices.get() > 0;
        System.out.println("threads: " + notices.get() + " outbid notices, none sent while holding the auction's lock: OK");
    }

    /** The bug for comparison: read the highest, check, then write, with no lock. Both bids pass the check against
        the same old price, and the lower one is written last: Rs 1,100 ends up "highest" after Rs 1,200 was accepted. */
    static long lostUpdateWithoutLock() throws InterruptedException {
        long[] price = { 1_000 };
        CountDownLatch bothRead = new CountDownLatch(2);
        CountDownLatch highWritten = new CountDownLatch(1);
        List<Long> accepted = Collections.synchronizedList(new ArrayList<>());
        Runnable low = () -> {
            long seen = price[0];
            bothRead.countDown();
            try { bothRead.await(); highWritten.await(); } catch (InterruptedException e) { }
            if (1_100 >= seen + TIERED.step(seen)) { price[0] = 1_100; accepted.add(1_100L); }
        };
        Runnable high = () -> {
            long seen = price[0];
            bothRead.countDown();
            try { bothRead.await(); } catch (InterruptedException e) { }
            if (1_200 >= seen + TIERED.step(seen)) { price[0] = 1_200; accepted.add(1_200L); }
            highWritten.countDown();
        };
        runAll(List.of(low, high));
        assert accepted.size() == 2;
        return price[0];
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        proxy();
        rulesAndTable();
        concurrency();
        long p = lostUpdateWithoutLock();
        assert p == 1_100;
        System.out.println("for comparison: no lock, both bids checked against Rs 1,000, both accepted, final price " + rs(p)
                + " though Rs 1,200 was bid");
        System.out.println("OnlineAuction: OK");
    }
}
