import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Consumer;

/* Page 04 · Modelling a domain. The library model from the page, each rule checked with an assert.
   1. Value objects: MemberId, CopyId, Isbn and Money check their rules once, in the constructor.
   2. Kinds of things: MemberType is an enum with data only, MediaType an enum with behaviour per
      constant, FinePolicy a strategy that the librarian can swap at run time (amnesty week).
   3. The Member aggregate: Member is the root; Loan objects live inside it and are changed only
      through Member. Member protects its invariants (loan limit, fines, overdue loans, renewals)
      and records domain events.
   4. Copy is a second, small aggregate: one copy, one borrower at a time; reference copies stay in.
   5. Repositories: one per aggregate (members, copies), in memory.
   6. LendingService: the application service that loads both aggregates, asks each to do its part,
      saves them and publishes the events.
   7. The anaemic version of the same rule, and the entry point that forgot to copy it.
   Money is in paise (1 rupee = 100 paise) so the sums are exact. */
public class LibraryModel {

    /* ---------- 1. Value objects ---------- */
    record MemberId(String value) {
        MemberId {
            if (value == null || !value.matches("M-\\d+")) throw new IllegalArgumentException("bad member id: " + value);
        }
    }

    record CopyId(String value) {
        CopyId {
            if (value == null || !value.matches("C-\\d+")) throw new IllegalArgumentException("bad copy id: " + value);
        }
    }

    record Isbn(String value) {
        Isbn {
            if (value == null || !value.matches("\\d{13}")) throw new IllegalArgumentException("ISBN must be 13 digits");
        }
    }

    record Money(long paise) {
        static final Money ZERO = new Money(0);
        Money {
            if (paise < 0) throw new IllegalArgumentException("negative money");
        }
        static Money rupees(long r) { return new Money(r * 100); }
        Money plus(Money other) { return new Money(paise + other.paise); }
        Money times(long n) { return new Money(paise * n); }
        boolean atLeast(Money other) { return paise >= other.paise; }
    }

    /* ---------- 2. Kinds of things ---------- */
    // Only data differs between the kinds: an enum with fields.
    enum MemberType {
        STUDENT(3), STAFF(5);
        final int maxLoans;
        MemberType(int maxLoans) { this.maxLoans = maxLoans; }
    }

    // Behaviour is fixed per kind: an enum with a method body per constant.
    enum MediaType {
        BOOK {
            int loanDays() { return 14; }
            Money finePerDay() { return Money.rupees(5); }
        },
        DVD {
            int loanDays() { return 7; }
            Money finePerDay() { return Money.rupees(20); }
        },
        REFERENCE {
            int loanDays() { throw new IllegalStateException("reference copies never leave the library"); }
            Money finePerDay() { return Money.ZERO; }
        };
        abstract int loanDays();
        abstract Money finePerDay();
        boolean lendable() { return this != REFERENCE; }
    }

    // Behaviour is swapped at run time: a strategy object.
    interface FinePolicy {
        Money fineFor(MediaType type, long daysLate);
    }
    static final class StandardFines implements FinePolicy {
        public Money fineFor(MediaType type, long daysLate) {
            return type.finePerDay().times(Math.max(0, daysLate));
        }
    }
    static final class AmnestyWeek implements FinePolicy {
        public Money fineFor(MediaType type, long daysLate) { return Money.ZERO; }
    }

    /* ---------- 3. Domain events ---------- */
    sealed interface LibraryEvent permits BookBorrowed, BookReturned {}
    record BookBorrowed(MemberId member, CopyId copy, LocalDate due) implements LibraryEvent {}
    record BookReturned(MemberId member, CopyId copy, Money fine) implements LibraryEvent {}

    /* ---------- 3. The Member aggregate ---------- */
    // An entity inside the aggregate. Only Member creates and changes it.
    static final class Loan {
        private final CopyId copy;
        private final MediaType type;
        private LocalDate due;
        private int renewals;

        private Loan(CopyId copy, MediaType type, LocalDate due) {
            this.copy = copy; this.type = type; this.due = due;
        }
        CopyId copy() { return copy; }
        LocalDate due() { return due; }
        int renewals() { return renewals; }
        boolean overdueOn(LocalDate day) { return day.isAfter(due); }
        long daysLateOn(LocalDate day) { return Math.max(0, ChronoUnit.DAYS.between(due, day)); }
    }

    // A read-only snapshot handed to callers, so nobody outside can change a Loan.
    record LoanView(CopyId copy, LocalDate due, int renewals) {}

    // The aggregate root: the only door into the cluster.
    static final class Member {
        static final Money FINE_LIMIT = Money.rupees(100);
        static final int MAX_RENEWALS = 2;

        private final MemberId id;
        private final MemberType type;
        private final Map<CopyId, Loan> loans = new HashMap<>();
        private Money finesOwed = Money.ZERO;
        private final List<LibraryEvent> events = new ArrayList<>();

        Member(MemberId id, MemberType type) {
            this.id = Objects.requireNonNull(id);
            this.type = Objects.requireNonNull(type);
        }

        Loan borrow(CopyId copy, MediaType media, LocalDate today) {
            if (!media.lendable()) throw new IllegalStateException("reference copies stay in the library");
            if (loans.containsKey(copy)) throw new IllegalStateException("already borrowed " + copy.value());
            if (loans.size() >= type.maxLoans) throw new IllegalStateException("loan limit " + type.maxLoans + " reached");
            if (finesOwed.atLeast(FINE_LIMIT)) throw new IllegalStateException("fines of ₹100 or more unpaid");
            if (hasOverdueLoan(today)) throw new IllegalStateException("an overdue loan must come back first");
            Loan loan = new Loan(copy, media, today.plusDays(media.loanDays()));
            loans.put(copy, loan);
            events.add(new BookBorrowed(id, copy, loan.due));
            return loan;
        }

        void renew(CopyId copy, LocalDate today) {
            Loan loan = openLoan(copy);
            if (loan.renewals >= MAX_RENEWALS) throw new IllegalStateException("renewed twice already");
            if (loan.overdueOn(today)) throw new IllegalStateException("cannot renew an overdue loan");
            loan.due = loan.due.plusDays(loan.type.loanDays());
            loan.renewals++;
        }

        Money giveBack(CopyId copy, LocalDate today, FinePolicy policy) {
            Loan loan = openLoan(copy);
            Money fine = policy.fineFor(loan.type, loan.daysLateOn(today));
            finesOwed = finesOwed.plus(fine);
            loans.remove(copy);
            events.add(new BookReturned(id, copy, fine));
            return fine;
        }

        void payFines() { finesOwed = Money.ZERO; }

        boolean hasOverdueLoan(LocalDate today) {
            return loans.values().stream().anyMatch(l -> l.overdueOn(today));
        }
        private Loan openLoan(CopyId copy) {
            Loan loan = loans.get(copy);
            if (loan == null) throw new IllegalStateException("no open loan for " + copy.value());
            return loan;
        }

        MemberId id() { return id; }
        Money finesOwed() { return finesOwed; }
        List<LoanView> loans() {                    // a copy out, never the map itself
            return loans.values().stream().map(l -> new LoanView(l.copy, l.due, l.renewals)).toList();
        }
        List<LibraryEvent> pullEvents() {           // hand the events over once, then forget them
            List<LibraryEvent> out = List.copyOf(events);
            events.clear();
            return out;
        }
    }

    /* ---------- 4. The Copy aggregate ---------- */
    enum CopyStatus { ON_SHELF, ON_LOAN }

    static final class Copy {
        private final CopyId id;
        private final Isbn title;                   // refers to the Title aggregate by id only
        private final MediaType media;
        private CopyStatus status = CopyStatus.ON_SHELF;
        private MemberId borrower;

        Copy(CopyId id, Isbn title, MediaType media) { this.id = id; this.title = title; this.media = media; }

        boolean available() { return status == CopyStatus.ON_SHELF && media.lendable(); }
        void lendTo(MemberId member) {
            if (!media.lendable()) throw new IllegalStateException("reference copy");
            if (status == CopyStatus.ON_LOAN) throw new IllegalStateException(id.value() + " is already on loan");
            status = CopyStatus.ON_LOAN;
            borrower = member;
        }
        void returned() { status = CopyStatus.ON_SHELF; borrower = null; }

        CopyId id() { return id; }
        Isbn title() { return title; }
        MediaType media() { return media; }
        CopyStatus status() { return status; }
        Optional<MemberId> borrower() { return Optional.ofNullable(borrower); }
    }

    /* ---------- 5. Repositories: one per aggregate ---------- */
    interface MemberRepository {
        Optional<Member> find(MemberId id);
        void save(Member m);
    }
    interface CopyRepository {
        Optional<Copy> find(CopyId id);
        void save(Copy c);
    }
    static final class InMemoryMembers implements MemberRepository {
        private final Map<MemberId, Member> byId = new HashMap<>();
        public Optional<Member> find(MemberId id) { return Optional.ofNullable(byId.get(id)); }
        public void save(Member m) { byId.put(m.id(), m); }
    }
    static final class InMemoryCopies implements CopyRepository {
        private final Map<CopyId, Copy> byId = new HashMap<>();
        public Optional<Copy> find(CopyId id) { return Optional.ofNullable(byId.get(id)); }
        public void save(Copy c) { byId.put(c.id(), c); }
    }

    /* ---------- 6. The application service ---------- */
    static final class LendingService {
        private final MemberRepository members;
        private final CopyRepository copies;
        private final List<Consumer<LibraryEvent>> listeners = new ArrayList<>();
        private FinePolicy fines = new StandardFines();

        LendingService(MemberRepository members, CopyRepository copies) {
            this.members = members; this.copies = copies;
        }
        void onEvent(Consumer<LibraryEvent> l) { listeners.add(l); }
        void useFinePolicy(FinePolicy p) { fines = Objects.requireNonNull(p); }

        LocalDate borrow(MemberId memberId, CopyId copyId, LocalDate today) {
            Member member = members.find(memberId).orElseThrow();
            Copy copy = copies.find(copyId).orElseThrow();
            if (!copy.available()) throw new IllegalStateException(copyId.value() + " is not available");
            Loan loan = member.borrow(copyId, copy.media(), today);   // the member's rules
            copy.lendTo(memberId);                                     // the copy's rule
            members.save(member);
            copies.save(copy);
            publish(member.pullEvents());
            return loan.due();
        }

        Money giveBack(MemberId memberId, CopyId copyId, LocalDate today) {
            Member member = members.find(memberId).orElseThrow();
            Copy copy = copies.find(copyId).orElseThrow();
            Money fine = member.giveBack(copyId, today, fines);
            copy.returned();
            members.save(member);
            copies.save(copy);
            publish(member.pullEvents());
            return fine;
        }

        private void publish(List<LibraryEvent> events) {
            for (LibraryEvent e : events) for (Consumer<LibraryEvent> l : listeners) l.accept(e);
        }
    }

    /* ---------- 7. The anaemic version: data bags and a service that holds the rule ---------- */
    static final class MemberData {                  // getters and setters, no rules
        private int openLoans;
        private long finesPaise;
        int getOpenLoans() { return openLoans; }
        void setOpenLoans(int n) { openLoans = n; }
        long getFinesPaise() { return finesPaise; }
        void setFinesPaise(long p) { finesPaise = p; }
    }
    static final class DeskService {                 // the desk team wrote the checks
        void borrow(MemberData m) {
            if (m.getOpenLoans() >= 3) throw new IllegalStateException("limit");
            if (m.getFinesPaise() >= 10_000) throw new IllegalStateException("fines");
            m.setOpenLoans(m.getOpenLoans() + 1);
        }
    }
    static final class KioskService {                // the kiosk team copied only one of them
        void borrow(MemberData m) {
            if (m.getOpenLoans() >= 3) throw new IllegalStateException("limit");
            m.setOpenLoans(m.getOpenLoans() + 1);
        }
    }

    static boolean refuses(Runnable r) {
        try { r.run(); return false; } catch (IllegalStateException | UnsupportedOperationException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        LocalDate jan1 = LocalDate.of(2026, 1, 1);

        // 1. Value objects: rules checked once; equal by value.
        assert new Money(500).equals(new Money(500));
        assert Money.rupees(5).times(3).equals(Money.rupees(15));
        boolean badIsbn = false;
        try { new Isbn("12-34"); } catch (IllegalArgumentException e) { badIsbn = true; }
        assert badIsbn : "an ISBN that is not 13 digits must be refused";
        boolean negative = false;
        try { new Money(-1); } catch (IllegalArgumentException e) { negative = true; }
        assert negative;

        // 2. Kinds: enum data, enum behaviour, strategy.
        assert MemberType.STUDENT.maxLoans == 3 && MemberType.STAFF.maxLoans == 5;
        assert MediaType.BOOK.loanDays() == 14 && MediaType.DVD.loanDays() == 7;
        assert !MediaType.REFERENCE.lendable();
        assert new StandardFines().fineFor(MediaType.DVD, 3).equals(Money.rupees(60));
        assert new AmnestyWeek().fineFor(MediaType.DVD, 3).equals(Money.ZERO);

        // 3 to 6. Wire the repositories and the service.
        InMemoryMembers members = new InMemoryMembers();
        InMemoryCopies copies = new InMemoryCopies();
        LendingService desk = new LendingService(members, copies);
        List<LibraryEvent> seen = new ArrayList<>();
        desk.onEvent(seen::add);

        MemberId asha = new MemberId("M-1");
        members.save(new Member(asha, MemberType.STUDENT));
        Isbn hobbit = new Isbn("9780261103344");
        for (int i = 1; i <= 5; i++) copies.save(new Copy(new CopyId("C-" + i), hobbit, MediaType.BOOK));
        copies.save(new Copy(new CopyId("C-9"), new Isbn("9780000000009"), MediaType.DVD));
        copies.save(new Copy(new CopyId("C-0"), new Isbn("9780198611868"), MediaType.REFERENCE));

        // Borrow three books: due 14 days later, one event each.
        LocalDate due = desk.borrow(asha, new CopyId("C-1"), jan1);
        assert due.equals(LocalDate.of(2026, 1, 15));
        desk.borrow(asha, new CopyId("C-2"), jan1);
        desk.borrow(asha, new CopyId("C-3"), jan1);
        assert seen.size() == 3 && seen.get(0) instanceof BookBorrowed b && b.copy().equals(new CopyId("C-1"));
        Member m = members.find(asha).orElseThrow();
        assert m.loans().size() == 3;

        // Invariant: a student may have at most 3 loans. The fourth is refused, and nothing changes.
        assert refuses(() -> desk.borrow(asha, new CopyId("C-4"), jan1));
        assert m.loans().size() == 3;
        assert copies.find(new CopyId("C-4")).orElseThrow().status() == CopyStatus.ON_SHELF;

        // The root hands out snapshots: changing what loans() returns cannot add a loan.
        assert refuses(() -> m.loans().add(new LoanView(new CopyId("C-5"), jan1, 0)));
        assert m.loans().size() == 3;

        // Copy invariant: one copy, one borrower. Reference copies never go out.
        MemberId ravi = new MemberId("M-2");
        members.save(new Member(ravi, MemberType.STAFF));
        assert refuses(() -> desk.borrow(ravi, new CopyId("C-1"), jan1));
        assert refuses(() -> desk.borrow(ravi, new CopyId("C-0"), jan1));

        // Renewals: at most two, each adds the loan period again.
        m.renew(new CopyId("C-1"), jan1);
        m.renew(new CopyId("C-1"), jan1);
        assert m.loans().stream().filter(l -> l.copy().equals(new CopyId("C-1"))).findFirst().orElseThrow().due()
                .equals(LocalDate.of(2026, 2, 12));
        assert refuses(() -> m.renew(new CopyId("C-1"), jan1));

        // Return C-2 eight days late (due 15 Jan, back 23 Jan): ₹5 a day = ₹40.
        Money fine = desk.giveBack(asha, new CopyId("C-2"), LocalDate.of(2026, 1, 23));
        assert fine.equals(Money.rupees(40)) && m.finesOwed().equals(Money.rupees(40));
        assert seen.get(seen.size() - 1) instanceof BookReturned r && r.fine().equals(Money.rupees(40));
        assert copies.find(new CopyId("C-2")).orElseThrow().available();

        // Invariant: no borrowing while a loan is overdue (C-3 was due 15 Jan).
        assert m.hasOverdueLoan(LocalDate.of(2026, 1, 23));
        assert refuses(() -> desk.borrow(asha, new CopyId("C-4"), LocalDate.of(2026, 1, 23)));

        // Amnesty week: the librarian swaps the fine policy; the model does not change.
        desk.useFinePolicy(new AmnestyWeek());
        assert desk.giveBack(asha, new CopyId("C-3"), LocalDate.of(2026, 1, 30)).equals(Money.ZERO);
        desk.useFinePolicy(new StandardFines());

        // Invariant: fines of ₹100 or more block borrowing. A DVD 3 days late costs ₹60; ₹40 + ₹60 = ₹100.
        desk.borrow(asha, new CopyId("C-9"), LocalDate.of(2026, 1, 30));   // due 6 Feb
        desk.giveBack(asha, new CopyId("C-9"), LocalDate.of(2026, 2, 9));
        assert m.finesOwed().equals(Money.rupees(100));
        assert refuses(() -> desk.borrow(asha, new CopyId("C-4"), LocalDate.of(2026, 2, 9)));
        m.payFines();
        desk.borrow(asha, new CopyId("C-4"), LocalDate.of(2026, 2, 9));
        assert m.loans().size() == 2;   // C-1 (still out, renewed) and C-4

        // 7. Anaemic: the same fine rule lives in two services, and the kiosk copy is missing it.
        MemberData d = new MemberData();
        d.setFinesPaise(15_000);
        assert refuses(() -> new DeskService().borrow(d));
        assert !refuses(() -> new KioskService().borrow(d));   // the kiosk lets her borrow
        assert d.getOpenLoans() == 1;
        d.setOpenLoans(99);                                     // and any caller can set anything
        assert d.getOpenLoans() == 99;

        System.out.println("borrow: 3 loans, 4th refused; due " + due + "; events " + seen.size());
        System.out.println("fines: 8 days late on a book = " + fine.paise() / 100 + " rupees; amnesty = 0");
        System.out.println("anaemic: desk refuses, kiosk lends to a member owing 150 rupees");
        System.out.println("LibraryModel: OK");
    }
}
