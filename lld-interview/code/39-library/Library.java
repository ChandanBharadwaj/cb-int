import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.Comparator;
import java.util.Deque;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;

/* Page 39 · Design a library management system. It finishes the small library that page 04 modelled:
   the same Title, Copy, Member, Loan, MemberType, MediaType and FinePolicy, now with reservations, holds,
   fines with a cap, an injected clock, a catalogue index, notifications and real-thread tests.
   - Isbn, Title         a title is the catalogue entry (one ISBN, authors, subjects, a MediaType). It owns its
                         copies, its FIFO reservation queue, and ONE LOCK that guards all of them.
   - Copy, CopyStatus    one physical object with a barcode and a shelf. Its status moves only along the
                         table NEXT: AVAILABLE, ON_LOAN, ON_HOLD_SHELF, IN_REPAIR, LOST, WITHDRAWN.
   - Member, Loan        the Member aggregate (page 04): open loans, recorded fines, payments, its own lock.
                         The rules live on the objects: Member.whyNotBorrow, Loan.renew (a rich model).
   - Rules               the EXAMPLE numbers as data: renewals, the fine level that blocks borrowing, hold
                         pickup days, the "due soon" notice. MemberType holds the loan limit, MediaType the
                         loan days and the fine per day (the same values as page 04).
   - FinePolicy          a strategy: CappedDailyFine (per day, with a cap per loan) or Amnesty (no fines).
                         A fine is an immutable record, created once, when the copy comes back.
   - Reservation         per title, not per copy. When a copy is free it goes to the hold shelf for the
                         first member in the queue, with a pickup deadline. An expired hold passes on.
   - Catalogue           index maps: title word, author word and subject to a set of ISBNs.
   - LibraryService      the front door. Lock order is always title, then member, so no two threads can
                         wait for each other in a circle. Events are collected under the locks and sent
                         to LibraryListeners after the locks are released.
   - Time comes from a java.time.Clock passed in; the tests move a TestClock forward by days.
   Amounts are whole rupees in a long. Every number is an example, not any real library's rule.
   main() runs the flows, the edge cases, the state table, and real-thread tests: one copy scanned at two
   desks, many members reserving the last copies, returns racing reservations and walk-ins, one member at
   many desks, and listeners called outside the locks. */
public class Library {

    // ================= example values =================
    /** EXAMPLE rules, as data: change a number, not the code. */
    record Rules(int maxRenewals, long blockAtRupees, int holdDays, int dueSoonDays, long lostFeeRupees) {}
    static final Rules RULES = new Rules(2, 100, 3, 2, 500);

    enum MemberType {                                   // only data differs: an enum with fields (page 04)
        STUDENT(3), STAFF(5);
        final int maxLoans;
        MemberType(int maxLoans) { this.maxLoans = maxLoans; }
    }

    enum MediaType {                                    // loan days and fine per day: EXAMPLE values from page 04
        BOOK(14, 5), DVD(7, 20), REFERENCE(0, 0);
        final int loanDays;
        final long finePerDay;
        MediaType(int loanDays, long finePerDay) { this.loanDays = loanDays; this.finePerDay = finePerDay; }
        boolean lendable() { return this != REFERENCE; }
    }

    // ================= values =================
    record Isbn(String value) {
        Isbn {
            if (value == null || !value.matches("\\d{13}")) throw new IllegalArgumentException("ISBN must be 13 digits");
        }
    }

    record Result(boolean ok, String reason) {
        static Result yes(String why) { return new Result(true, why); }
        static Result no(String why) { return new Result(false, why); }
    }

    record Event(String kind, String memberId, String text) {}

    interface LibraryListener { void on(Event e); }

    /** A fine is a fact: created once, never edited. Paying it is a separate record. */
    record Fine(long id, String memberId, long loanId, long rupees, String reason, LocalDate on) {}

    record Payment(String memberId, long rupees, LocalDate on) {}

    // ================= fines: a strategy =================
    interface FinePolicy { long fineFor(MediaType media, LocalDate due, LocalDate returned); }

    /** EXAMPLE: the media type's rate per day late, capped at `cap` rupees per loan. */
    record CappedDailyFine(long cap) implements FinePolicy {
        public long fineFor(MediaType media, LocalDate due, LocalDate returned) {
            long daysLate = Math.max(0, ChronoUnit.DAYS.between(due, returned));
            return Math.min(daysLate * media.finePerDay, cap);
        }
    }

    /** Amnesty week (page 04): the librarian swaps the policy; nothing else changes. */
    record Amnesty() implements FinePolicy {
        public long fineFor(MediaType media, LocalDate due, LocalDate returned) { return 0; }
    }

    // ================= the copy and its lifecycle =================
    enum CopyStatus { AVAILABLE, ON_LOAN, ON_HOLD_SHELF, IN_REPAIR, LOST, WITHDRAWN }

    static final Map<CopyStatus, Set<CopyStatus>> NEXT = Map.of(
            CopyStatus.AVAILABLE, EnumSet.of(CopyStatus.ON_LOAN, CopyStatus.ON_HOLD_SHELF, CopyStatus.IN_REPAIR),
            CopyStatus.ON_LOAN, EnumSet.of(CopyStatus.AVAILABLE, CopyStatus.ON_HOLD_SHELF, CopyStatus.IN_REPAIR, CopyStatus.LOST),
            CopyStatus.ON_HOLD_SHELF, EnumSet.of(CopyStatus.ON_LOAN, CopyStatus.AVAILABLE, CopyStatus.ON_HOLD_SHELF),
            CopyStatus.IN_REPAIR, EnumSet.of(CopyStatus.AVAILABLE, CopyStatus.WITHDRAWN),
            CopyStatus.LOST, EnumSet.of(CopyStatus.AVAILABLE, CopyStatus.WITHDRAWN),
            CopyStatus.WITHDRAWN, EnumSet.noneOf(CopyStatus.class));

    static boolean legal(CopyStatus from, CopyStatus to) { return NEXT.get(from).contains(to); }

    static final class Copy {
        final String barcode;
        final Isbn isbn;
        final String shelf;
        CopyStatus status = CopyStatus.AVAILABLE;
        String borrower;                                 // set while ON_LOAN
        Reservation hold;                                // set while ON_HOLD_SHELF
        Copy(String barcode, Isbn isbn, String shelf) { this.barcode = barcode; this.isbn = isbn; this.shelf = shelf; }

        void move(CopyStatus to) {
            if (!legal(status, to)) throw new IllegalStateException(barcode + ": " + status + " -> " + to + " is not allowed");
            status = to;
        }
    }

    // ================= reservations: per title, first come first served =================
    enum ResStatus { WAITING, READY, FULFILLED, CANCELLED, EXPIRED }

    static final class Reservation {
        final long id;
        final String memberId;
        final Isbn isbn;
        ResStatus status = ResStatus.WAITING;
        String copy;                                     // the barcode on the hold shelf, once READY
        LocalDate pickupBy;
        Reservation(long id, String memberId, Isbn isbn) { this.id = id; this.memberId = memberId; this.isbn = isbn; }
    }

    static final class Title {
        final Isbn isbn;
        final String name;
        final List<String> authors;
        final Set<String> subjects;
        final MediaType media;
        final List<Copy> copies = new ArrayList<>();
        final Deque<Reservation> queue = new ArrayDeque<>();    // WAITING only, oldest first
        final ReentrantLock lock = new ReentrantLock();         // guards copies, queue and holds of this title
        Title(Isbn isbn, String name, List<String> authors, Set<String> subjects, MediaType media) {
            this.isbn = isbn; this.name = name; this.authors = authors; this.subjects = subjects; this.media = media;
        }
        Copy firstAvailable() {
            for (Copy c : copies) if (c.status == CopyStatus.AVAILABLE) return c;
            return null;
        }
    }

    // ================= the member aggregate: rules live with the data =================
    static final class Loan {
        final long id;
        final String barcode;
        final Isbn isbn;
        final MediaType media;
        final String memberId;
        final LocalDate borrowedOn;
        LocalDate due;
        int renewals;
        LocalDate returnedOn;
        boolean overdueSent;
        Loan(long id, String barcode, Isbn isbn, MediaType media, String memberId, LocalDate on) {
            this.id = id; this.barcode = barcode; this.isbn = isbn; this.media = media; this.memberId = memberId;
            this.borrowedOn = on; this.due = on.plusDays(media.loanDays);
        }

        boolean overdue(LocalDate today) { return returnedOn == null && today.isAfter(due); }

        /** Renew: the rule lives on the loan. Returns null when renewed, or the reason it is refused. */
        String renew(LocalDate today, boolean someoneWaiting, Rules rules) {
            if (returnedOn != null) return "this loan is closed";
            if (overdue(today)) return "an overdue loan cannot be renewed; return it first";
            if (renewals >= rules.maxRenewals()) return "already renewed " + renewals + " times (the limit)";
            if (someoneWaiting) return "another member has reserved this title";
            due = due.plusDays(media.loanDays);         // EXAMPLE: a renewal adds one loan period to the due date
            renewals++;
            return null;
        }
    }

    static final class Member {
        final String id;
        final String name;
        final MemberType type;
        final Map<String, Loan> open = new LinkedHashMap<>();   // by barcode
        final List<Fine> fines = new ArrayList<>();
        final List<Payment> payments = new ArrayList<>();
        final ReentrantLock lock = new ReentrantLock();
        Member(String id, String name, MemberType type) { this.id = id; this.name = name; this.type = type; }

        long owes() {
            long f = 0, p = 0;
            for (Fine x : fines) f += x.rupees();
            for (Payment x : payments) p += x.rupees();
            return f - p;
        }

        /** Fines still growing on loans not yet returned: computed on demand, never stored. */
        long accruing(LocalDate today, FinePolicy policy) {
            long sum = 0;
            for (Loan l : open.values()) sum += policy.fineFor(l.media, l.due, today);
            return sum;
        }

        /** The member's own rules for a new loan. null = may borrow. */
        String whyNotBorrow(LocalDate today, Rules rules) {
            if (open.size() >= type.maxLoans) return "loan limit " + type.maxLoans + " reached";
            if (owes() >= rules.blockAtRupees()) return "fines of Rs " + owes() + " unpaid (limit Rs " + rules.blockAtRupees() + ")";
            for (Loan l : open.values()) if (l.overdue(today)) return "an overdue loan (" + l.barcode + ") must come back first";
            return null;
        }

        boolean holdsCopyOf(Isbn isbn) {
            for (Loan l : open.values()) if (l.isbn.equals(isbn)) return true;
            return false;
        }
    }

    // ================= catalogue search: index maps =================
    enum Field { TITLE, AUTHOR, SUBJECT }

    static final class Catalogue {
        final Map<Isbn, Title> byIsbn = new ConcurrentHashMap<>();
        final Map<Field, Map<String, Set<Isbn>>> index = new EnumMap<>(Field.class);
        Catalogue() { for (Field f : Field.values()) index.put(f, new HashMap<>()); }

        static List<String> words(String s) {
            List<String> out = new ArrayList<>();
            for (String w : s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) if (!w.isEmpty()) out.add(w);
            return out;
        }

        synchronized void add(Title t) {
            byIsbn.put(t.isbn, t);
            for (String w : words(t.name)) put(Field.TITLE, w, t.isbn);
            for (String a : t.authors) for (String w : words(a)) put(Field.AUTHOR, w, t.isbn);
            for (String s : t.subjects) put(Field.SUBJECT, s.toLowerCase(Locale.ROOT), t.isbn);
        }

        private void put(Field f, String key, Isbn isbn) { index.get(f).computeIfAbsent(key, x -> new HashSet<>()).add(isbn); }

        /** Every word of the query must match (an AND); each word is one map lookup. */
        synchronized List<Title> search(Field f, String query) {
            List<String> ws = f == Field.SUBJECT ? List.of(query.toLowerCase(Locale.ROOT).trim()) : words(query);
            if (ws.isEmpty()) return List.of();
            Set<Isbn> hits = null;
            for (String w : ws) {
                Set<Isbn> s = index.get(f).getOrDefault(w, Set.of());
                if (hits == null) hits = new HashSet<>(s); else hits.retainAll(s);
            }
            List<Title> out = new ArrayList<>();
            for (Isbn i : hits) out.add(byIsbn.get(i));
            out.sort(Comparator.comparing(t -> t.name));
            return out;
        }
    }

    // ================= the service =================
    static final class LibraryService {
        final Clock clock;
        final Rules rules;
        volatile FinePolicy fines;
        final Catalogue catalogue = new Catalogue();
        final Map<String, Member> members = new ConcurrentHashMap<>();
        final Map<String, Copy> copies = new ConcurrentHashMap<>();
        final Map<Long, Reservation> reservations = new ConcurrentHashMap<>();
        final List<LibraryListener> listeners = new CopyOnWriteArrayList<>();
        final AtomicLong ids = new AtomicLong();

        LibraryService(Clock clock, Rules rules, FinePolicy fines) { this.clock = clock; this.rules = rules; this.fines = fines; }

        LocalDate today() { return LocalDate.now(clock); }

        Title addTitle(String isbn, String name, List<String> authors, Set<String> subjects, MediaType media) {
            Title t = new Title(new Isbn(isbn), name, authors, subjects, media);
            catalogue.add(t);
            return t;
        }

        Copy addCopy(String isbn, String barcode, String shelf) {
            Title t = catalogue.byIsbn.get(new Isbn(isbn));
            Copy c = new Copy(barcode, t.isbn, shelf);
            t.lock.lock();
            try { t.copies.add(c); copies.put(barcode, c); } finally { t.lock.unlock(); }
            return c;
        }

        Member join(String id, String name, MemberType type) {
            Member m = new Member(id, name, type);
            members.put(id, m);
            return m;
        }

        Title titleOf(String barcode) { return catalogue.byIsbn.get(copies.get(barcode).isbn); }

        /** Borrow one copy. Lock order: the title, then the member. */
        Result borrow(String memberId, String barcode) {
            Member m = members.get(memberId);
            Copy c = copies.get(barcode);
            if (m == null || c == null) return Result.no("no such member or copy");
            Title t = titleOf(barcode);
            List<Event> events = new ArrayList<>();
            Result r;
            t.lock.lock();
            try {
                m.lock.lock();
                try {
                    LocalDate today = today();
                    if (!t.media.lendable()) return Result.no("reference copies stay in the library");
                    boolean myHold = c.status == CopyStatus.ON_HOLD_SHELF && c.hold.memberId.equals(memberId);
                    if (c.status == CopyStatus.ON_HOLD_SHELF && !myHold)
                        return Result.no(barcode + " is on the hold shelf for another member");
                    if (c.status != CopyStatus.AVAILABLE && !myHold) return Result.no(barcode + " is " + c.status);
                    if (myHold && today.isAfter(c.hold.pickupBy))           // decided by the date, even if the job is late
                        return Result.no("your hold ended on " + c.hold.pickupBy);
                    String why = m.whyNotBorrow(today, rules);
                    if (why != null) return Result.no(why);
                    if (myHold) { c.hold.status = ResStatus.FULFILLED; c.hold = null; }
                    c.move(CopyStatus.ON_LOAN);
                    c.borrower = memberId;
                    Loan loan = new Loan(ids.incrementAndGet(), barcode, t.isbn, t.media, memberId, today);
                    m.open.put(barcode, loan);
                    events.add(new Event("BORROWED", memberId, barcode + " due " + loan.due));
                    r = Result.yes("due " + loan.due);
                } finally { m.lock.unlock(); }
            } finally { t.lock.unlock(); }
            publish(events);
            return r;
        }

        /** Return a copy at the desk: close the loan, record any fine, then shelve the copy. */
        Result giveBack(String barcode, boolean damaged) {
            Copy c = copies.get(barcode);
            if (c == null) return Result.no("no such copy");
            Title t = titleOf(barcode);
            List<Event> events = new ArrayList<>();
            Result r;
            t.lock.lock();
            try {
                if (c.status != CopyStatus.ON_LOAN) return Result.no(barcode + " is not on loan");
                Member m = members.get(c.borrower);
                long fine;
                m.lock.lock();
                try {
                    LocalDate today = today();
                    Loan loan = m.open.remove(barcode);
                    loan.returnedOn = today;
                    fine = fines.fineFor(loan.media, loan.due, today);
                    if (fine > 0) m.fines.add(new Fine(ids.incrementAndGet(), m.id, loan.id, fine, "LATE", today));
                } finally { m.lock.unlock(); }
                c.borrower = null;
                if (damaged) c.move(CopyStatus.IN_REPAIR);
                else shelveLocked(t, c, events);
                r = Result.yes(fine > 0 ? "late: fine Rs " + fine : "on time");
            } finally { t.lock.unlock(); }
            publish(events);
            return r;
        }

        /** A free copy (returned, repaired, found, or its hold lapsed) goes to the first member waiting for its
            title, with a pickup deadline; if nobody waits, it goes back on the open shelf. Title lock held. */
        private void shelveLocked(Title t, Copy c, List<Event> events) {
            Reservation next = t.queue.pollFirst();
            if (next == null) {
                if (c.status != CopyStatus.AVAILABLE) c.move(CopyStatus.AVAILABLE);
                return;
            }
            c.move(CopyStatus.ON_HOLD_SHELF);
            c.hold = next;
            next.status = ResStatus.READY;
            next.copy = c.barcode;
            next.pickupBy = today().plusDays(rules.holdDays());
            events.add(new Event("HOLD_READY", next.memberId, t.name + " (" + c.barcode + ") is ready; pick up by " + next.pickupBy));
        }

        Result renew(String memberId, String barcode) {
            Member m = members.get(memberId);
            Copy c = copies.get(barcode);
            if (m == null || c == null) return Result.no("no such member or copy");
            Title t = titleOf(barcode);
            t.lock.lock();                               // the queue is read, so the title lock is needed too
            try {
                m.lock.lock();
                try {
                    Loan l = m.open.get(barcode);
                    if (l == null) return Result.no("no open loan of " + barcode);
                    String why = l.renew(today(), !t.queue.isEmpty(), rules);
                    return why == null ? Result.yes("due " + l.due) : Result.no(why);
                } finally { m.lock.unlock(); }
            } finally { t.lock.unlock(); }
        }

        /** Reserve a title (not a copy). If a copy is on the shelf it goes to the hold shelf at once. */
        Result reserve(String memberId, String isbn) {
            Member m = members.get(memberId);
            Title t = catalogue.byIsbn.get(new Isbn(isbn));
            if (m == null || t == null) return Result.no("no such member or title");
            List<Event> events = new ArrayList<>();
            Result r;
            t.lock.lock();
            try {
                if (!t.media.lendable()) return Result.no("reference titles cannot be reserved");
                for (Reservation x : t.queue) if (x.memberId.equals(memberId)) return Result.no("already in the queue");
                for (Copy c : t.copies)
                    if (c.status == CopyStatus.ON_HOLD_SHELF && c.hold.memberId.equals(memberId)) return Result.no("a copy is already waiting for you");
                m.lock.lock();
                try { if (m.holdsCopyOf(t.isbn)) return Result.no("you already have a copy of this title"); }
                finally { m.lock.unlock(); }
                Reservation res = new Reservation(ids.incrementAndGet(), memberId, t.isbn);
                reservations.put(res.id, res);
                t.queue.addLast(res);
                Copy free = t.firstAvailable();
                if (free != null) shelveLocked(t, free, events);   // takes the first in the queue: FIFO holds
                r = Result.yes(res.status == ResStatus.READY ? "ready now: " + res.copy : "number " + t.queue.size() + " in the queue");
            } finally { t.lock.unlock(); }
            publish(events);
            return r;
        }

        Result cancel(long reservationId) {
            Reservation res = reservations.get(reservationId);
            if (res == null) return Result.no("no such reservation");
            Title t = catalogue.byIsbn.get(res.isbn);
            List<Event> events = new ArrayList<>();
            t.lock.lock();
            try {
                if (res.status == ResStatus.WAITING) t.queue.remove(res);
                else if (res.status == ResStatus.READY) {
                    Copy c = copies.get(res.copy);
                    c.hold = null;
                    res.status = ResStatus.CANCELLED;
                    shelveLocked(t, c, events);
                } else return Result.no("reservation is " + res.status);
                res.status = ResStatus.CANCELLED;
            } finally { t.lock.unlock(); }
            publish(events);
            return Result.yes("cancelled");
        }

        /** The daily job: expire holds not picked up, then send "due soon" and "overdue" notices. */
        void tick() {
            List<Event> events = new ArrayList<>();
            LocalDate today = today();
            for (Title t : catalogue.byIsbn.values()) {
                t.lock.lock();
                try {
                    for (Copy c : t.copies) {
                        if (c.status == CopyStatus.ON_HOLD_SHELF && today.isAfter(c.hold.pickupBy)) {
                            Reservation gone = c.hold;
                            gone.status = ResStatus.EXPIRED;
                            c.hold = null;
                            events.add(new Event("HOLD_EXPIRED", gone.memberId, t.name + " was not picked up"));
                            shelveLocked(t, c, events);
                        }
                    }
                } finally { t.lock.unlock(); }
            }
            for (Member m : members.values()) {
                m.lock.lock();
                try {
                    for (Loan l : m.open.values()) {
                        if (l.due.minusDays(rules.dueSoonDays()).equals(today))
                            events.add(new Event("DUE_SOON", m.id, l.barcode + " is due " + l.due));
                        if (l.overdue(today) && !l.overdueSent) {
                            l.overdueSent = true;
                            events.add(new Event("OVERDUE", m.id, l.barcode + " was due " + l.due));
                        }
                    }
                } finally { m.lock.unlock(); }
            }
            publish(events);
        }

        Result pay(String memberId, long rupees) {
            Member m = members.get(memberId);
            m.lock.lock();
            try {
                if (rupees <= 0 || rupees > m.owes()) return Result.no("pay between Rs 1 and Rs " + m.owes());
                m.payments.add(new Payment(memberId, rupees, today()));
                return Result.yes("owes Rs " + m.owes());
            } finally { m.lock.unlock(); }
        }

        /** The member reports a borrowed copy lost: the loan closes with an EXAMPLE replacement fee. */
        Result reportLost(String memberId, String barcode) {
            Member m = members.get(memberId);
            Copy c = copies.get(barcode);
            Title t = titleOf(barcode);
            t.lock.lock();
            try {
                m.lock.lock();
                try {
                    Loan l = m.open.remove(barcode);
                    if (l == null) return Result.no("no open loan of " + barcode);
                    l.returnedOn = today();
                    c.move(CopyStatus.LOST);
                    c.borrower = null;
                    m.fines.add(new Fine(ids.incrementAndGet(), memberId, l.id, rules.lostFeeRupees(), "LOST", today()));
                    return Result.yes("replacement fee Rs " + rules.lostFeeRupees());
                } finally { m.lock.unlock(); }
            } finally { t.lock.unlock(); }
        }

        /** Librarian moves: damaged, repaired, found, withdrawn. Repaired and found copies are shelved. */
        Result librarian(String barcode, CopyStatus to) {
            Copy c = copies.get(barcode);
            Title t = titleOf(barcode);
            List<Event> events = new ArrayList<>();
            t.lock.lock();
            try {
                if (!legal(c.status, to) || c.status == CopyStatus.ON_LOAN || c.status == CopyStatus.ON_HOLD_SHELF)
                    return Result.no(c.status + " -> " + to + " is not a librarian move");
                c.move(to);
                if (to == CopyStatus.AVAILABLE) shelveLocked(t, c, events);   // someone may be waiting
            } finally { t.lock.unlock(); }
            publish(events);
            return Result.yes(barcode + " is " + c.status);
        }

        void publish(List<Event> events) {                // after every lock is released
            for (Event e : events) for (LibraryListener l : listeners) l.on(e);
        }

        /** Invariants of one title, checked by the tests. */
        String checkTitle(Title t) {
            t.lock.lock();
            try {
                boolean available = false;
                for (Copy c : t.copies) {
                    if (c.status == CopyStatus.AVAILABLE) available = true;
                    if (c.status == CopyStatus.ON_HOLD_SHELF && (c.hold == null || c.hold.status != ResStatus.READY || !c.barcode.equals(c.hold.copy)))
                        return c.barcode + " is on the hold shelf without a ready reservation";
                    if (c.status != CopyStatus.ON_HOLD_SHELF && c.hold != null) return c.barcode + " has a hold but is " + c.status;
                    if ((c.status == CopyStatus.ON_LOAN) != (c.borrower != null)) return c.barcode + " borrower does not match status";
                }
                if (available && !t.queue.isEmpty()) return "a member is waiting while a copy of " + t.name + " is on the shelf";
                for (Reservation r : t.queue) if (r.status != ResStatus.WAITING) return "queue holds a " + r.status + " reservation";
                return null;
            } finally { t.lock.unlock(); }
        }
    }

    // ================= for comparison: the anaemic version of renew =================
    /** A data bag: every field has a setter, no rules. */
    static final class LoanData {
        private LocalDate due;
        private int renewals;
        LocalDate getDue() { return due; }
        void setDue(LocalDate d) { due = d; }
        int getRenewals() { return renewals; }
        void setRenewals(int n) { renewals = n; }
    }

    static final class DeskRenewals {                    // the desk team wrote every check
        String renew(LoanData l, LocalDate today, boolean someoneWaiting) {
            if (today.isAfter(l.getDue())) return "overdue";
            if (l.getRenewals() >= 2) return "limit";
            if (someoneWaiting) return "reserved";
            l.setDue(l.getDue().plusDays(14));
            l.setRenewals(l.getRenewals() + 1);
            return null;
        }
    }

    static final class AppRenewals {                     // the app team copied two of the three
        String renew(LoanData l, LocalDate today, boolean someoneWaiting) {
            if (today.isAfter(l.getDue())) return "overdue";
            if (l.getRenewals() >= 2) return "limit";
            l.setDue(l.getDue().plusDays(14));
            l.setRenewals(l.getRenewals() + 1);
            return null;
        }
    }

    // ================= a clock the tests can move =================
    static final class TestClock extends Clock {
        private volatile Instant now;
        TestClock(LocalDate start) { now = start.atStartOfDay(ZoneOffset.UTC).toInstant(); }
        void plusDays(long n) { now = now.plus(Duration.ofDays(n)); }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    // ================= demo and checks =================
    static final String HOBBIT = "9780261102217", DUNE = "9780441172719", ATLAS = "9780199543458";
    static final LocalDate DAY1 = LocalDate.of(2026, 3, 2);

    static LibraryService library(TestClock clock, List<Event> log) {
        LibraryService s = new LibraryService(clock, RULES, new CappedDailyFine(200));
        s.addTitle(HOBBIT, "The Hobbit", List.of("J. R. R. Tolkien"), Set.of("fantasy", "classics"), MediaType.BOOK);
        s.addTitle(DUNE, "Dune", List.of("Frank Herbert"), Set.of("science fiction", "classics"), MediaType.BOOK);
        s.addTitle(ATLAS, "Oxford Atlas of the World", List.of("Oxford"), Set.of("geography"), MediaType.REFERENCE);
        s.addCopy(HOBBIT, "C-17", "F-TOL");
        s.addCopy(HOBBIT, "C-18", "F-TOL");
        s.addCopy(DUNE, "C-30", "SF-HER");
        s.addCopy(ATLAS, "C-90", "REF-1");
        s.join("M-1", "Asha", MemberType.STUDENT);
        s.join("M-2", "Ben", MemberType.STAFF);
        s.join("M-3", "Chen", MemberType.STUDENT);
        if (log != null) s.listeners.add(log::add);
        return s;
    }

    static List<String> kinds(List<Event> log, String member) {
        List<String> out = new ArrayList<>();
        for (Event e : log) if (member == null || member.equals(e.memberId())) out.add(e.kind());
        return out;
    }

    static void flows() {
        TestClock clock = new TestClock(DAY1);
        List<Event> log = new CopyOnWriteArrayList<>();
        LibraryService s = library(clock, log);
        Member asha = s.members.get("M-1");

        // borrow, the due date, and the reference rule
        assert s.borrow("M-1", "C-17").ok();
        assert asha.open.get("C-17").due.equals(DAY1.plusDays(14));
        assert s.borrow("M-1", "C-90").reason().equals("reference copies stay in the library");
        assert !s.borrow("M-2", "C-17").ok() : "a copy on loan cannot be lent again";

        // renew twice, then the limit
        assert s.renew("M-1", "C-17").ok();
        assert s.renew("M-1", "C-17").ok();
        assert asha.open.get("C-17").due.equals(DAY1.plusDays(42));
        assert s.renew("M-1", "C-17").reason().startsWith("already renewed 2 times");

        // a reservation blocks renewal; reservations are per title, FIFO
        assert s.borrow("M-2", "C-18").ok();
        assert s.reserve("M-3", HOBBIT).reason().equals("number 1 in the queue");
        assert s.renew("M-2", "C-18").reason().equals("another member has reserved this title");
        assert s.reserve("M-1", HOBBIT).reason().equals("you already have a copy of this title");
        assert s.reserve("M-3", HOBBIT).reason().equals("already in the queue");

        // Ben returns on time: the copy goes to the hold shelf for Chen, not back on the shelf
        clock.plusDays(10);
        assert s.giveBack("C-18", false).reason().equals("on time");
        Copy c18 = s.copies.get("C-18");
        assert c18.status == CopyStatus.ON_HOLD_SHELF && c18.hold.memberId.equals("M-3");
        assert c18.hold.pickupBy.equals(DAY1.plusDays(13));
        assert kinds(log, "M-3").contains("HOLD_READY");
        assert s.borrow("M-1", "C-18").reason().equals("C-18 is on the hold shelf for another member");
        assert s.borrow("M-3", "C-18").ok() : "the holder picks it up";

        // Asha returns 5 days late: 5 x Rs 5 = Rs 25, recorded once as an immutable Fine
        clock.plusDays(37);                              // day 48; due was day 43
        s.tick();
        assert kinds(log, "M-1").contains("OVERDUE");
        assert asha.accruing(s.today(), s.fines) == 25 : "computed on demand while still out";
        assert s.borrow("M-1", "C-30").reason().startsWith("an overdue loan");
        assert s.giveBack("C-17", false).reason().equals("late: fine Rs 25");
        assert asha.owes() == 25 && asha.fines.get(0).reason().equals("LATE");
        assert s.copies.get("C-17").status == CopyStatus.AVAILABLE : "nobody waiting: back on the shelf";

        // the cap: a DVD 30 days late is 30 x Rs 20 = Rs 600, capped at Rs 200
        assert new CappedDailyFine(200).fineFor(MediaType.DVD, DAY1, DAY1.plusDays(30)) == 200;
        assert new CappedDailyFine(200).fineFor(MediaType.BOOK, DAY1, DAY1.plusDays(3)) == 15;
        assert new CappedDailyFine(200).fineFor(MediaType.BOOK, DAY1, DAY1.minusDays(3)) == 0 : "early is free";

        // blocked at Rs 100 owed, unblocked after paying
        assert s.borrow("M-1", "C-30").ok();
        clock.plusDays(30);                               // 16 days late: Rs 80, total Rs 105
        assert s.giveBack("C-30", false).reason().equals("late: fine Rs 80");
        assert asha.owes() == 105;
        assert s.borrow("M-1", "C-17").reason().startsWith("fines of Rs 105 unpaid");
        assert !s.pay("M-1", 200).ok();
        assert s.pay("M-1", 10).ok() && asha.owes() == 95;
        assert s.borrow("M-1", "C-17").ok() : "below Rs 100 again";

        // amnesty: swap the strategy, nothing else changes
        s.fines = new Amnesty();
        clock.plusDays(40);
        assert s.giveBack("C-17", false).reason().equals("on time") && asha.owes() == 95;
        s.fines = new CappedDailyFine(200);

        // the student loan limit is 3, staff 5
        Member ben = s.members.get("M-2");
        assert ben.type.maxLoans == 5 && asha.type.maxLoans == 3;
        System.out.println("flows: borrow, renew x2 then refused, reserved title not renewable, return -> hold shelf for Chen, late fine Rs 25, cap Rs 200, blocked at Rs 105 until paid, amnesty: OK");
    }

    static void holds() {
        TestClock clock = new TestClock(DAY1);
        List<Event> log = new CopyOnWriteArrayList<>();
        LibraryService s = library(clock, log);
        assert s.borrow("M-1", "C-17").ok() && s.borrow("M-1", "C-18").ok();
        assert s.reserve("M-2", HOBBIT).ok() && s.reserve("M-3", HOBBIT).ok();
        Reservation ben = s.reservations.values().stream().filter(r -> r.memberId.equals("M-2")).findFirst().orElseThrow();
        Reservation chen = s.reservations.values().stream().filter(r -> r.memberId.equals("M-3")).findFirst().orElseThrow();

        // C-17 comes back: Ben is first. He does not pick it up in 3 days: it passes to Chen.
        assert s.giveBack("C-17", false).ok();
        assert ben.status == ResStatus.READY && ben.copy.equals("C-17");
        clock.plusDays(3);
        s.tick();
        assert ben.status == ResStatus.READY : "the last pickup day still counts";
        clock.plusDays(1);
        assert s.borrow("M-2", "C-17").reason().startsWith("your hold ended") : "lapsed before the job ran";
        s.tick();
        assert ben.status == ResStatus.EXPIRED && chen.status == ResStatus.READY && chen.copy.equals("C-17");
        assert kinds(log, "M-2").contains("HOLD_EXPIRED");

        // Chen cancels: nobody else waits, so C-17 goes back on the shelf
        assert s.cancel(chen.id).ok();
        assert s.copies.get("C-17").status == CopyStatus.AVAILABLE && chen.status == ResStatus.CANCELLED;
        assert !s.cancel(chen.id).ok();

        // a reservation while a copy is on the shelf goes to the hold shelf at once
        assert s.reserve("M-3", HOBBIT).reason().equals("ready now: C-17");

        // cancelling a waiting reservation removes it from the queue
        assert s.reserve("M-2", HOBBIT).reason().equals("number 1 in the queue");
        long benAgain = s.reservations.values().stream().filter(r -> r.memberId.equals("M-2") && r.status == ResStatus.WAITING).findFirst().orElseThrow().id;
        assert s.cancel(benAgain).ok();
        assert s.titleOf("C-17").queue.isEmpty();

        // damaged return goes to repair; repaired goes to the next member waiting
        assert s.reserve("M-2", HOBBIT).ok();
        assert s.giveBack("C-18", true).ok() && s.copies.get("C-18").status == CopyStatus.IN_REPAIR;
        assert s.librarian("C-18", CopyStatus.AVAILABLE).ok();
        assert s.copies.get("C-18").status == CopyStatus.ON_HOLD_SHELF && s.copies.get("C-18").hold.memberId.equals("M-2");

        // lost: replacement fee; found: back on the shelf
        assert s.borrow("M-1", "C-30").ok();
        assert s.reportLost("M-1", "C-30").reason().equals("replacement fee Rs 500");
        assert s.copies.get("C-30").status == CopyStatus.LOST && s.members.get("M-1").owes() == 500;
        assert s.librarian("C-30", CopyStatus.AVAILABLE).ok() && s.copies.get("C-30").status == CopyStatus.AVAILABLE;
        assert !s.librarian("C-17", CopyStatus.WITHDRAWN).ok() : "a held copy cannot be withdrawn";

        // due soon: 2 days before the due date
        TestClock c2 = new TestClock(DAY1);
        List<Event> log2 = new ArrayList<>();
        LibraryService s2 = library(c2, log2);
        s2.borrow("M-2", "C-30");
        c2.plusDays(12);
        s2.tick();
        assert kinds(log2, "M-2").equals(List.of("BORROWED", "DUE_SOON"));
        for (Title t : s.catalogue.byIsbn.values()) assert s.checkTitle(t) == null : s.checkTitle(t);
        System.out.println("holds: Ben's hold expires after 3 days -> Chen; Chen cancels -> shelf; reserve with a copy on the shelf -> ready now; damaged -> repair -> next in queue; lost fee Rs 500; due-soon notice: OK");
    }

    static void tableAndSearch() {
        int illegal = 0;
        for (CopyStatus a : CopyStatus.values())
            for (CopyStatus b : CopyStatus.values()) {
                Copy c = new Copy("C-1", new Isbn(HOBBIT), "X");
                c.status = a;
                boolean ok;
                try { c.move(b); ok = true; } catch (IllegalStateException e) { ok = false; }
                assert ok == legal(a, b);
                if (!ok) illegal++;
            }
        assert illegal == 22 : illegal;

        LibraryService s = library(new TestClock(DAY1), null);
        Catalogue cat = s.catalogue;
        assert cat.search(Field.AUTHOR, "tolkien").get(0).name.equals("The Hobbit");
        assert cat.search(Field.SUBJECT, "Classics").size() == 2;
        assert cat.search(Field.TITLE, "the hobbit").size() == 1;
        assert cat.search(Field.TITLE, "hobbit dune").isEmpty() : "every word must match";
        assert cat.search(Field.TITLE, "  ").isEmpty();

        // the anaemic version: the app forgot the reservation rule
        LoanData d = new LoanData();
        d.setDue(DAY1.plusDays(14));
        assert new DeskRenewals().renew(d, DAY1, true).equals("reserved");
        assert new AppRenewals().renew(d, DAY1, true) == null : "the app renews a reserved book";
        System.out.println("table: " + illegal + " illegal (from, to) pairs refused; search by author, subject and every title word: OK; anaemic app renewed a reserved loan");
    }

    // ---------------- real-thread tests ----------------
    static void runAll(List<Runnable> jobs) throws InterruptedException {
        CyclicBarrier go = new CyclicBarrier(jobs.size());
        List<Thread> ts = new ArrayList<>();
        for (Runnable j : jobs) ts.add(new Thread(() -> {
            try { go.await(); } catch (Exception e) { throw new RuntimeException(e); }
            j.run();
        }));
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
    }

    static void sameCopyTwoDesks() throws InterruptedException {
        int rounds = 200, desks = 8;
        for (int r = 0; r < rounds; r++) {
            LibraryService s = library(new TestClock(DAY1), null);
            for (int i = 0; i < desks; i++) s.join("M-" + (10 + i), "m" + i, MemberType.STAFF);
            AtomicInteger ok = new AtomicInteger();
            List<Runnable> jobs = new ArrayList<>();
            for (int i = 0; i < desks; i++) { String id = "M-" + (10 + i); jobs.add(() -> { if (s.borrow(id, "C-30").ok()) ok.incrementAndGet(); }); }
            runAll(jobs);
            int open = 0;
            for (Member m : s.members.values()) open += m.open.size();
            assert ok.get() == 1 && open == 1 : "one copy, one loan: " + ok.get();
        }
        System.out.println("threads: " + rounds + " rounds x " + desks + " desks scanning the same copy: exactly one loan each time: OK");
    }

    static void lastCopies() throws InterruptedException {
        int rounds = 100, people = 20;
        for (int r = 0; r < rounds; r++) {
            LibraryService s = library(new TestClock(DAY1), null);
            s.addCopy(HOBBIT, "C-19", "F-TOL");
            for (int i = 0; i < people; i++) s.join("M-" + (10 + i), "m" + i, MemberType.STUDENT);
            List<Runnable> jobs = new ArrayList<>();
            for (int i = 0; i < people; i++) { String id = "M-" + (10 + i); jobs.add(() -> s.reserve(id, HOBBIT)); }
            runAll(jobs);
            Title t = s.catalogue.byIsbn.get(new Isbn(HOBBIT));
            Set<String> heldCopies = new HashSet<>();
            int ready = 0;
            for (Reservation x : s.reservations.values()) if (x.status == ResStatus.READY) { ready++; heldCopies.add(x.copy); }
            assert ready == 3 && heldCopies.size() == 3 : "3 copies, 3 holds, no copy held twice";
            assert t.queue.size() == people - 3;
            long prev = -1;
            for (Reservation x : t.queue) { assert x.id > prev; prev = x.id; }
            assert s.checkTitle(t) == null : s.checkTitle(t);
        }
        System.out.println("threads: " + rounds + " rounds x " + people + " members reserving 3 copies at once: 3 holds on 3 different copies, 17 waiting in order: OK");
    }

    static void returnsRacingReservations() throws InterruptedException {
        int rounds = 150;
        int walkInLoans = 0;
        for (int r = 0; r < rounds; r++) {
            TestClock clock = new TestClock(DAY1);
            LibraryService s = library(clock, null);
            s.addCopy(HOBBIT, "C-19", "F-TOL");
            s.addCopy(HOBBIT, "C-20", "F-TOL");
            String[] cs = { "C-17", "C-18", "C-19", "C-20" };
            for (int i = 0; i < 4; i++) { s.join("M-" + (20 + i), "out" + i, MemberType.STAFF); assert s.borrow("M-" + (20 + i), cs[i]).ok(); }
            for (int i = 0; i < 6; i++) s.join("M-" + (30 + i), "res" + i, MemberType.STUDENT);
            s.join("M-99", "walk-in", MemberType.STAFF);
            List<Runnable> jobs = new ArrayList<>();
            for (String c : cs) jobs.add(() -> s.giveBack(c, false));
            for (int i = 0; i < 6; i++) { String id = "M-" + (30 + i); jobs.add(() -> s.reserve(id, HOBBIT)); }
            jobs.add(() -> { for (int k = 0; k < 200; k++) for (String c : cs) s.borrow("M-99", c); });
            runAll(jobs);
            Title t = s.catalogue.byIsbn.get(new Isbn(HOBBIT));
            assert s.checkTitle(t) == null : s.checkTitle(t);
            int walk = s.members.get("M-99").open.size(), ready = 0, avail = 0;
            for (Reservation x : s.reservations.values()) if (x.status == ResStatus.READY) ready++;
            for (Copy c : t.copies) if (c.status == CopyStatus.AVAILABLE) avail++;
            assert walk + ready + avail == 4 : "every copy is lent, held or on the shelf";
            assert ready + t.queue.size() == 6 : "no reservation lost";
            walkInLoans += walk;
        }
        System.out.println("threads: " + rounds + " rounds of 4 returns, 6 reservations and a walk-in at once: no hold lost, nobody waits while a copy is on the shelf (walk-in got " + walkInLoans + " copies in total): OK");
    }

    static void oneMemberManyDesks() throws InterruptedException {
        int rounds = 100;
        for (int r = 0; r < rounds; r++) {
            LibraryService s = library(new TestClock(DAY1), null);
            List<String> barcodes = new ArrayList<>();
            for (int i = 0; i < 8; i++) {
                String isbn = String.format("978000000%04d", i);
                s.addTitle(isbn, "Book " + i, List.of("A"), Set.of("x"), MediaType.BOOK);
                s.addCopy(isbn, "C-" + (100 + i), "X");
                barcodes.add("C-" + (100 + i));
            }
            List<Runnable> jobs = new ArrayList<>();
            for (String b : barcodes) jobs.add(() -> s.borrow("M-1", b));
            runAll(jobs);
            assert s.members.get("M-1").open.size() == 3 : "student limit 3, got " + s.members.get("M-1").open.size();
        }
        System.out.println("threads: " + rounds + " rounds of one student at 8 desks: never more than 3 loans: OK");
    }

    static void listenersOutsideLocks() throws InterruptedException {
        TestClock clock = new TestClock(DAY1);
        LibraryService s = library(clock, null);
        AtomicInteger calls = new AtomicInteger(), bad = new AtomicInteger();
        s.listeners.add(e -> {
            calls.incrementAndGet();
            for (Title t : s.catalogue.byIsbn.values()) if (t.lock.isHeldByCurrentThread()) bad.incrementAndGet();
            for (Member m : s.members.values()) if (m.lock.isHeldByCurrentThread()) bad.incrementAndGet();
        });
        s.borrow("M-1", "C-17");
        s.borrow("M-2", "C-18");
        List<Runnable> jobs = new ArrayList<>();
        jobs.add(() -> s.reserve("M-3", HOBBIT));
        jobs.add(() -> s.giveBack("C-17", false));
        jobs.add(() -> s.giveBack("C-18", false));
        runAll(jobs);
        clock.plusDays(30);
        s.tick();
        assert calls.get() >= 4 && bad.get() == 0 : calls + " " + bad;
        System.out.println("threads: " + calls.get() + " notices, none sent while a title or member lock was held: OK");
    }

    /** The bug on purpose: two reservations read the same AVAILABLE copy with no lock, then both write. */
    static int doubleHoldWithoutLock() throws InterruptedException {
        Copy c = new Copy("C-17", new Isbn(HOBBIT), "F-TOL");
        CyclicBarrier bothRead = new CyclicBarrier(2);
        List<String> heldFor = new CopyOnWriteArrayList<>();
        List<Runnable> jobs = new ArrayList<>();
        for (String who : List.of("Asha", "Ben")) jobs.add(() -> {
            boolean free = c.status == CopyStatus.AVAILABLE;          // check
            try { bothRead.await(); } catch (Exception e) { throw new RuntimeException(e); }
            if (free) { c.status = CopyStatus.ON_HOLD_SHELF; heldFor.add(who); }   // act
        });
        runAll(jobs);
        return heldFor.size();
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        holds();
        tableAndSearch();
        sameCopyTwoDesks();
        lastCopies();
        returnsRacingReservations();
        oneMemberManyDesks();
        listenersOutsideLocks();
        int n = doubleHoldWithoutLock();
        assert n == 2;
        System.out.println("for comparison: no lock, both reservations saw C-17 AVAILABLE, and the one copy was put on the hold shelf for " + n + " members");
        System.out.println("Library: OK");
    }
}
