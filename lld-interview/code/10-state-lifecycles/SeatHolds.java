import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 10 · State and lifecycles: seat holds that expire, with an injected clock.
   A hold is HELD for 10 minutes, then CONFIRMED (paid), RELEASED (the customer let go)
   or EXPIRED (time ran out). Nothing happens by itself when the 10 minutes end, so two
   ways turn a stale HELD row into EXPIRED:
   - lazy expiry: whoever reads the hold checks the clock and expires it on the spot;
   - a sweeper: a scheduled job that expires every stale hold in one pass.
   Every change is a compare-and-set, move(expected, next), the in-memory form of
   UPDATE holds SET status = ? WHERE id = ? AND status = 'HELD'.
   The confirm-vs-expire race: confirm checks the hold, charges the card (slow), then writes.
   If the sweeper expires the hold in between and another customer takes the seat, a plain
   write sells the seat twice; the compare-and-set write loses, and the card is voided.
   Tests run on a TestClock that only moves when the test says so. */
public class SeatHolds {

    enum HoldStatus { HELD, CONFIRMED, EXPIRED, RELEASED }

    static final class Hold {
        final String id, seat, customer; final Instant expiresAt;
        private HoldStatus status = HoldStatus.HELD;
        Hold(String id, String seat, String customer, Instant expiresAt) {
            this.id = id; this.seat = seat; this.customer = customer; this.expiresAt = expiresAt;
        }
        synchronized HoldStatus status() { return status; }
        /* compare-and-set: changes the status only if nobody changed it first */
        synchronized boolean move(HoldStatus expected, HoldStatus next) {
            if (status != expected) return false;
            status = next;
            return true;
        }
        synchronized void overwrite(HoldStatus next) { status = next; }   // the bug: no check
    }

    static final class BookingService {
        final Clock clock; final Duration holdFor;
        final Map<String, Hold> holds = new ConcurrentHashMap<>();
        final List<String> log = Collections.synchronizedList(new ArrayList<>());
        private final AtomicInteger seq = new AtomicInteger();

        BookingService(Clock clock, Duration holdFor) { this.clock = clock; this.holdFor = holdFor; }

        boolean live(Hold h) { return clock.instant().isBefore(h.expiresAt); }

        void expire(Hold h, String by) {
            if (h.move(HoldStatus.HELD, HoldStatus.EXPIRED)) log.add(h.id + " EXPIRED by " + by);
        }

        /* lazy expiry: reading a stale hold expires it */
        Hold read(String holdId) {
            Hold h = holds.get(holdId);
            if (h.status() == HoldStatus.HELD && !live(h)) expire(h, "read");
            return h;
        }

        List<Hold> owners(String seat) {
            List<Hold> out = new ArrayList<>();
            for (Hold h : holds.values()) {
                if (!h.seat.equals(seat)) continue;
                read(h.id);
                if (h.status() == HoldStatus.HELD || h.status() == HoldStatus.CONFIRMED) out.add(h);
            }
            return out;
        }

        synchronized Hold hold(String seat, String customer) {
            if (!owners(seat).isEmpty()) return null;                  // seat taken
            Hold h = new Hold("h-" + seq.incrementAndGet(), seat, customer, clock.instant().plus(holdFor));
            holds.put(h.id, h);
            log.add(h.id + " HELD " + seat + " for " + customer);
            return h;
        }

        String confirm(String holdId) { return confirmSafe(holdId, () -> { }, () -> { }); }

        String release(String holdId) {
            return holds.get(holdId).move(HoldStatus.HELD, HoldStatus.RELEASED) ? "released" : "refused";
        }

        /* the sweeper: one pass over every hold; a scheduled job runs it every few minutes */
        int sweep() {
            int n = 0;
            for (Hold h : holds.values())
                if (h.status() == HoldStatus.HELD && !live(h)) { expire(h, "sweeper"); n++; }
            return n;
        }

        /* BAD: check, charge, then write without checking again */
        String confirmPlain(String holdId, Runnable chargeCard) {
            Hold h = read(holdId);
            if (h.status() != HoldStatus.HELD) return "refused: hold is " + h.status();
            chargeCard.run();                                          // slow: the world moves on
            h.overwrite(HoldStatus.CONFIRMED);
            return "confirmed";
        }

        /* GOOD: the final write is a compare-and-set; the loser undoes its side effect */
        String confirmSafe(String holdId, Runnable chargeCard, Runnable voidCard) {
            Hold h = read(holdId);
            if (h.status() != HoldStatus.HELD) return "refused: hold is " + h.status();
            chargeCard.run();
            if (h.move(HoldStatus.HELD, HoldStatus.CONFIRMED)) { log.add(h.id + " CONFIRMED"); return "confirmed"; }
            voidCard.run();
            return "refused: hold became " + h.status() + " during payment";
        }
    }

    static final class TestClock extends Clock {
        private volatile Instant now;
        TestClock(Instant start) { now = start; }
        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        TestClock clock = new TestClock(Instant.parse("2026-03-02T18:00:00Z"));
        BookingService b = new BookingService(clock, Duration.ofMinutes(10));

        // 1. confirm inside the 10 minutes
        Hold a5 = b.hold("A5", "asha");
        assert b.hold("A5", "ravi") == null : "a live hold blocks the seat";
        clock.advance(Duration.ofMinutes(9));
        assert b.confirm(a5.id).equals("confirmed") && a5.status() == HoldStatus.CONFIRMED;

        // 2. confirm at exactly 10 minutes: the hold has expired (expiry is "now >= expiresAt")
        Hold b1 = b.hold("B1", "asha");
        clock.advance(Duration.ofMinutes(10));
        assert b.confirm(b1.id).equals("refused: hold is EXPIRED");

        // 3. lazy expiry: the stored status stays HELD until somebody reads it
        Hold c1 = b.hold("C1", "asha");
        clock.advance(Duration.ofMinutes(11));
        assert c1.status() == HoldStatus.HELD : "nothing ran at 10 minutes";
        assert b.owners("C1").isEmpty() && c1.status() == HoldStatus.EXPIRED : "the read expired it";
        assert b.hold("C1", "ravi") != null;

        // 4. the sweeper expires every stale hold in one pass, and a second pass finds none
        Hold d1 = b.hold("D1", "asha"), d2 = b.hold("D2", "meera");
        clock.advance(Duration.ofMinutes(12));
        int swept = b.sweep();
        assert d1.status() == HoldStatus.EXPIRED && d2.status() == HoldStatus.EXPIRED && swept >= 2;
        assert b.sweep() == 0 : "running the sweeper again changes nothing";

        // 5. release, then a late confirm is refused
        Hold e1 = b.hold("E1", "asha");
        assert b.release(e1.id).equals("released") && b.confirm(e1.id).equals("refused: hold is RELEASED");

        // 6. the race, step by step: the card takes 2 s; the hold expires meanwhile; ravi takes the seat
        for (boolean safe : new boolean[] { false, true }) {
            BookingService s = new BookingService(clock, Duration.ofMinutes(10));
            Hold mine = s.hold("A7", "asha");
            clock.advance(Duration.ofMinutes(9).plusSeconds(59));
            AtomicInteger voided = new AtomicInteger();
            Runnable slowCard = () -> {
                clock.advance(Duration.ofSeconds(2));                  // 10:01 now
                s.sweep();                                             // expires asha's hold
                assert s.hold("A7", "ravi") != null : "the seat looked free, so ravi took it";
            };
            String r = safe ? s.confirmSafe(mine.id, slowCard, voided::incrementAndGet)
                            : s.confirmPlain(mine.id, slowCard);
            int owners = s.owners("A7").size();
            if (!safe) assert r.equals("confirmed") && owners == 2 : "plain write: A7 sold twice";
            else assert r.equals("refused: hold became EXPIRED during payment") && owners == 1 && voided.get() == 1;
        }

        // 7. real threads: confirm and the sweeper hit the same hold at once, 300 times
        int confirmedWins = 0, expiredWins = 0;
        for (int round = 0; round < 300; round++) {
            BookingService s = new BookingService(clock, Duration.ofMinutes(10));
            Hold h = s.hold("Z" + round, "asha");
            AtomicInteger charged = new AtomicInteger(), voided = new AtomicInteger();
            String[] result = new String[1];
            CountDownLatch go = new CountDownLatch(1);
            Thread payer = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                result[0] = s.confirmSafe(h.id, charged::incrementAndGet, voided::incrementAndGet);
            });
            Thread sweeper = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                s.expire(h, "sweeper");                                // already chose this hold as stale
            });
            payer.start(); sweeper.start(); go.countDown(); payer.join(); sweeper.join();
            HoldStatus end = h.status();
            assert end == HoldStatus.CONFIRMED || end == HoldStatus.EXPIRED;
            assert (end == HoldStatus.CONFIRMED) == result[0].equals("confirmed") : "the answer matches the row";
            assert charged.get() - voided.get() == (end == HoldStatus.CONFIRMED ? 1 : 0) : "money only for a confirmed seat";
            if (end == HoldStatus.CONFIRMED) confirmedWins++; else expiredWins++;
        }
        assert confirmedWins + expiredWins == 300;

        System.out.println("confirm at 9 min: confirmed; at 10 min: refused (expired)");
        System.out.println("lazy: HELD until read at 11 min; sweeper: 2 expired, second pass 0");
        System.out.println("race: plain write sells A7 twice; compare-and-set refuses and voids the card");
        System.out.println("threads: 300 rounds, exactly one winner each (" + confirmedWins + " confirmed, " + expiredWins + " expired)");
        System.out.println("SeatHolds: OK");
    }
}
