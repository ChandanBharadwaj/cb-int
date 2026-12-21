import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Supplier;

/* Page 13 · From classes to tables, APIs and services: the request side.
   A plain-Java stand-in for a Spring Boot app, one class per layer, so every request can be
   traced and asserted without a framework:
     Controller   @RestController: reads the DTO, validates its format (400), calls ONE service
                  method, maps the result to a DTO and a status (201 + Location + ETag, 200)
     Advice       @RestControllerAdvice: maps each exception type to a ProblemDetail-like body
     Service      @Transactional: begin, load, call the domain, save, commit; roll back on any
                  exception, so nothing is half-saved
     Booking      the domain object: refuses illegal changes (409) and broken business rules (422)
     Repository   one per aggregate root; save checks the version (optimistic locking)
   Each layer appends to a trace, and main asserts the order for each outcome:
   201 created, idempotent replay, 422 key reused, 400 validation, 409 seat taken, 412 stale
   If-Match, 422 too late to cancel, 409 already cancelled, 404, 503 with a rollback. */
public class BookingApi {

    /* ---------- the HTTP side: DTOs, a response and a problem body ---------- */
    record CreateBookingRequest(long showId, List<String> seats) {}
    record BookingView(String id, long showId, List<String> seats, String status, String total) {}
    record Problem(int status, String title, String detail) {}
    record Response(int status, Map<String, String> headers, Object body) {}

    /* ---------- the domain ---------- */
    enum Status { HELD, CONFIRMED, CANCELLED }

    static final class BookingRuleException extends RuntimeException { BookingRuleException(String m) { super(m); } }   // 422
    static final class IllegalTransition extends RuntimeException { IllegalTransition(String m) { super(m); } }        // 409
    static final class SeatTaken extends RuntimeException { SeatTaken(String m) { super(m); } }                        // 409
    static final class NotFound extends RuntimeException { NotFound(String m) { super(m); } }                          // 404
    static final class StaleVersion extends RuntimeException { StaleVersion(String m) { super(m); } }                  // 412
    static final class KeyReused extends RuntimeException { KeyReused(String m) { super(m); } }                        // 422
    static final class StoreDown extends RuntimeException { StoreDown(String m) { super(m); } }                        // 503

    static final class Booking {
        final String id; final long showId; final List<String> seats; final long totalPaise;
        Status status = Status.HELD; int version;
        Booking(String id, long showId, List<String> seats, long totalPaise) {
            this.id = id; this.showId = showId; this.seats = List.copyOf(seats); this.totalPaise = totalPaise;
        }
        Booking copy() { Booking b = new Booking(id, showId, seats, totalPaise); b.status = status; b.version = version; return b; }
        void confirm() {
            if (status != Status.HELD) throw new IllegalTransition("booking " + id + " is " + status + ", only HELD can be confirmed");
            status = Status.CONFIRMED;
        }
        void cancel(Instant now, Instant showStarts) {
            if (status == Status.CANCELLED) throw new IllegalTransition("booking " + id + " is already CANCELLED");
            if (now.isAfter(showStarts.minus(Duration.ofHours(1))))
                throw new BookingRuleException("cancellation closes 1 hour before the show");
            status = Status.CANCELLED;
        }
    }

    /* ---------- the repository: one per aggregate root, with a version check ---------- */
    static final class BookingRepository {
        final Map<String, Booking> rows = new HashMap<>();
        final Map<String, String> byKey = new HashMap<>();          // idempotency_key -> booking id
        final List<String> trace;
        boolean down;
        BookingRepository(List<String> trace) { this.trace = trace; }
        Booking find(String id) { trace.add("repo.find"); Booking b = rows.get(id); return b == null ? null : b.copy(); }
        boolean seatFree(long show, String seat) {
            for (Booking b : rows.values()) if (b.showId == show && b.status != Status.CANCELLED && b.seats.contains(seat)) return false;
            return true;
        }
        void insert(Booking b, String key) {
            trace.add("repo.insert");
            if (down) throw new StoreDown("database unavailable");
            for (String s : b.seats) if (!seatFree(b.showId, s)) throw new SeatTaken("seat " + s + " is taken");   // the unique index
            rows.put(b.id, b.copy());
            if (key != null) byKey.put(key, b.id);
        }
        void update(Booking b, int readVersion) {
            trace.add("repo.update");
            if (down) throw new StoreDown("database unavailable");
            Booking cur = rows.get(b.id);
            if (cur.version != readVersion) throw new StaleVersion("booking changed since version " + readVersion);
            Booking next = b.copy(); next.version = readVersion + 1;
            rows.put(b.id, next); b.version = next.version;
        }
        Map<String, Booking> snapshot() { Map<String, Booking> m = new HashMap<>(); rows.forEach((k, v) -> m.put(k, v.copy())); return m; }
        void restore(Map<String, Booking> m, Map<String, String> keys) { rows.clear(); rows.putAll(m); byKey.clear(); byKey.putAll(keys); }
    }

    /* ---------- the application service: one method = one use case = one transaction ---------- */
    static final class BookingService {
        final BookingRepository repo; final List<String> trace; final Supplier<Instant> clock;
        final Map<Long, Instant> showStarts = Map.of(7L, Instant.parse("2026-12-24T12:30:00Z"));
        int next = 1;
        BookingService(BookingRepository repo, List<String> trace, Supplier<Instant> clock) { this.repo = repo; this.trace = trace; this.clock = clock; }

        /* what @Transactional does around a public method: commit on success, roll back on a RuntimeException */
        <T> T inTransaction(Supplier<T> work) {
            trace.add("tx.begin");
            Map<String, Booking> before = repo.snapshot(); Map<String, String> keys = new HashMap<>(repo.byKey);
            try { T t = work.get(); trace.add("tx.commit"); return t; }
            catch (RuntimeException e) { repo.restore(before, keys); trace.add("tx.rollback"); throw e; }
        }
        Booking book(long showId, List<String> seats, String key) {
            return inTransaction(() -> {
                if (key != null && repo.byKey.containsKey(key)) {
                    Booking old = repo.find(repo.byKey.get(key));
                    if (old.showId != showId || !old.seats.equals(seats)) throw new KeyReused("key " + key + " was used for a different request");
                    trace.add("replay");
                    return old;                                      // same key, same request: the stored result
                }
                if (!showStarts.containsKey(showId)) throw new NotFound("show " + showId);
                Booking b = new Booking("B-" + next++, showId, seats, 25000L * seats.size());
                trace.add("domain.new");
                repo.insert(b, key);
                return b;
            });
        }
        Booking confirm(String id, int ifMatch) {
            return inTransaction(() -> {
                Booking b = load(id);
                b.confirm(); trace.add("domain.confirm");
                repo.update(b, ifMatch);
                return b;
            });
        }
        Booking cancel(String id, int ifMatch) {
            return inTransaction(() -> {
                Booking b = load(id);
                trace.add("domain.cancel");
                b.cancel(clock.get(), showStarts.get(b.showId));
                repo.update(b, ifMatch);
                return b;
            });
        }
        Booking get(String id) { return load(id); }
        private Booking load(String id) { Booking b = repo.find(id); if (b == null) throw new NotFound("booking " + id); return b; }
    }

    /* ---------- the controller and the advice ---------- */
    static final class BookingController {
        final BookingService svc; final List<String> trace;
        BookingController(BookingService svc, List<String> trace) { this.svc = svc; this.trace = trace; }

        /* POST /shows/{showId}/bookings   Idempotency-Key: ...   {"seats": ["F7", "F8"]} */
        Response create(long showId, CreateBookingRequest req, String key) {
            return handle(() -> {
                trace.add("controller.validate");
                if (req.seats() == null || req.seats().isEmpty() || req.seats().size() > 10)
                    throw new IllegalArgumentException("seats: between 1 and 10 seats");
                for (String s : req.seats())
                    if (!s.matches("[A-P]\\d{1,2}")) throw new IllegalArgumentException("seats: '" + s + "' is not a seat like F7");
                Booking b = svc.book(showId, req.seats(), key);
                return new Response(201, Map.of("Location", "/bookings/" + b.id, "ETag", etag(b)), view(b));
            });
        }
        /* POST /bookings/{id}/cancel   If-Match: "0" */
        Response cancel(String id, String ifMatch) {
            return handle(() -> {
                trace.add("controller.validate");
                Booking b = svc.cancel(id, parseIfMatch(ifMatch));
                return new Response(200, Map.of("ETag", etag(b)), view(b));
            });
        }
        Response confirm(String id, String ifMatch) {
            return handle(() -> { trace.add("controller.validate"); Booking b = svc.confirm(id, parseIfMatch(ifMatch)); return new Response(200, Map.of("ETag", etag(b)), view(b)); });
        }
        Response get(String id) {
            return handle(() -> { Booking b = svc.get(id); return new Response(200, Map.of("ETag", etag(b)), view(b)); });
        }
        static int parseIfMatch(String h) {
            if (h == null || !h.matches("\"\\d+\"")) throw new IllegalArgumentException("If-Match: send the ETag you read, like \"0\"");
            return Integer.parseInt(h.substring(1, h.length() - 1));
        }
        static String etag(Booking b) { return "\"" + b.version + "\""; }
        static BookingView view(Booking b) {      // the entity never leaves; a DTO does
            return new BookingView(b.id, b.showId, b.seats, b.status.name(), "INR " + b.totalPaise / 100 + ".00");
        }
        Response handle(Supplier<Response> call) {
            try { Response r = call.get(); trace.add("http." + r.status()); return r; }
            catch (RuntimeException e) { Problem p = Advice.toProblem(e); trace.add("advice." + p.status()); return new Response(p.status(), Map.of(), p); }
        }
    }

    /* @RestControllerAdvice: exception type -> status, in one place */
    static final class Advice {
        static Problem toProblem(RuntimeException e) {
            if (e instanceof IllegalArgumentException) return new Problem(400, "Invalid request", e.getMessage());
            if (e instanceof NotFound) return new Problem(404, "Not found", e.getMessage());
            if (e instanceof SeatTaken) return new Problem(409, "Seat taken", e.getMessage());
            if (e instanceof IllegalTransition) return new Problem(409, "Conflict with the booking's state", e.getMessage());
            if (e instanceof StaleVersion) return new Problem(412, "Precondition failed", e.getMessage());
            if (e instanceof BookingRuleException) return new Problem(422, "Business rule", e.getMessage());
            if (e instanceof KeyReused) return new Problem(422, "Idempotency key reused", e.getMessage());
            if (e instanceof StoreDown) return new Problem(503, "Try again later", "storage unavailable");   // no internals leak
            return new Problem(500, "Internal error", "see the logs");
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<String> trace = new ArrayList<>();
        Instant[] now = { Instant.parse("2026-12-24T09:00:00Z") };
        BookingRepository repo = new BookingRepository(trace);
        BookingService svc = new BookingService(repo, trace, () -> now[0]);
        BookingController api = new BookingController(svc, trace);
        Map<String, Integer> statuses = new LinkedHashMap<>();

        // 201: the full path through every layer
        Response r = api.create(7, new CreateBookingRequest(7, List.of("F7", "F8")), "k-1");
        assert r.status() == 201 && r.headers().get("Location").equals("/bookings/B-1") && r.headers().get("ETag").equals("\"0\"");
        assert trace.equals(List.of("controller.validate", "tx.begin", "domain.new", "repo.insert", "tx.commit", "http.201")) : trace;
        BookingView v = (BookingView) r.body();
        assert v.total().equals("INR 500.00") && v.status().equals("HELD");
        assert BookingView.class.getRecordComponents().length == 5;     // no version, no internal fields
        statuses.put("created", r.status());

        // the client never got the reply and retries with the same key: same booking, no second row
        trace.clear();
        r = api.create(7, new CreateBookingRequest(7, List.of("F7", "F8")), "k-1");
        assert r.status() == 201 && ((BookingView) r.body()).id().equals("B-1") && repo.rows.size() == 1 && trace.contains("replay");
        r = api.create(7, new CreateBookingRequest(7, List.of("A1")), "k-1");
        assert r.status() == 422;
        statuses.put("replay", 201); statuses.put("key reused", 422);

        // 400: the format is wrong, so no transaction is even started
        trace.clear();
        r = api.create(7, new CreateBookingRequest(7, List.of("F7; DROP")), null);
        assert r.status() == 400 && trace.equals(List.of("controller.validate", "advice.400")) : trace;
        statuses.put("bad seat", 400);

        // 409: F7 is taken; the transaction rolls back and nothing is saved
        trace.clear();
        r = api.create(7, new CreateBookingRequest(7, List.of("F9", "F7")), null);
        assert r.status() == 409 && ((Problem) r.body()).title().equals("Seat taken");
        assert trace.equals(List.of("controller.validate", "tx.begin", "domain.new", "repo.insert", "tx.rollback", "advice.409")) : trace;
        assert repo.rows.size() == 1 && repo.seatFree(7, "F9");
        statuses.put("seat taken", 409);

        // 412: confirm moves B-1 to version 1; a cancel sent with the old ETag "0" is refused
        assert api.confirm("B-1", "\"0\"").status() == 200;
        r = api.cancel("B-1", "\"0\"");
        assert r.status() == 412 && repo.rows.get("B-1").status == Status.CONFIRMED;
        statuses.put("stale If-Match", 412);

        // 422: a business rule says no (too close to the show), checked inside the domain object
        now[0] = Instant.parse("2026-12-24T12:00:00Z");
        trace.clear();
        r = api.cancel("B-1", "\"1\"");
        assert r.status() == 422 && ((Problem) r.body()).detail().contains("1 hour");
        assert trace.equals(List.of("controller.validate", "tx.begin", "repo.find", "domain.cancel", "tx.rollback", "advice.422")) : trace;
        statuses.put("too late", 422);

        // 200, then 409: cancel in time, then cancel again
        now[0] = Instant.parse("2026-12-24T10:00:00Z");
        trace.clear();
        r = api.cancel("B-1", "\"1\"");
        assert r.status() == 200 && r.headers().get("ETag").equals("\"2\"");
        assert trace.equals(List.of("controller.validate", "tx.begin", "repo.find", "domain.cancel", "repo.update", "tx.commit", "http.200")) : trace;
        r = api.cancel("B-1", "\"2\"");
        assert r.status() == 409;
        statuses.put("cancelled", 200); statuses.put("cancel twice", 409);

        // 404 and 503 (with a rollback: no half-saved booking)
        assert api.get("B-99").status() == 404;
        repo.down = true;
        r = api.create(7, new CreateBookingRequest(7, List.of("C3")), null);
        assert r.status() == 503 && ((Problem) r.body()).detail().equals("storage unavailable") && repo.rows.size() == 1;
        repo.down = false;
        statuses.put("unknown id", 404); statuses.put("db down", 503);

        System.out.println("full path: controller.validate > tx.begin > domain.new > repo.insert > tx.commit > http.201");
        System.out.println("statuses: " + statuses);
        System.out.println("BookingApi: OK");
    }
}
