import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/* Page 08 · Behavioural patterns: chain of responsibility.
   A request to POST /orders must pass three checks before the controller runs:
   is the caller logged in, are they over their rate limit, is the body valid?
   Before        one method with every check inline, in a fixed order.
   GoF chain     each handler holds the next one and either answers or passes on.
   Filter chain  the servlet style: each filter gets the request and a chain object, and
                 passes on by calling chain.next(req). A filter that does not call it stops
                 the request there, which is how authentication and rate limits answer early.
   main() asserts each claim the page makes. */
public class Chain {

    record Request(String token, String clientIp, String body) {}
    record Response(int status, String text) {}

    /* ---------------- before: every check in one method ---------------- */
    static Response handleBefore(Request r, Map<String, Integer> hits) {
        if (r.token() == null) return new Response(401, "log in first");
        int n = hits.merge(r.clientIp(), 1, Integer::sum);
        if (n > 2) return new Response(429, "slow down");
        if (r.body().isBlank()) return new Response(400, "empty body");
        return new Response(201, "order created");
        // a fourth check (fraud, feature flag, audit) is one more edit to this method
    }

    /* ---------------- GoF style: each handler holds the next ---------------- */
    abstract static class Handler {
        private Handler next;
        Handler then(Handler next) { this.next = next; return next; }   // returns next, so calls chain
        Response handle(Request r) { return next == null ? new Response(404, "nobody handled it") : next.handle(r); }
    }

    static final class AuthHandler extends Handler {
        @Override Response handle(Request r) {
            return r.token() == null ? new Response(401, "log in first") : super.handle(r);
        }
    }

    static final class CreateOrderHandler extends Handler {
        @Override Response handle(Request r) { return new Response(201, "order created"); }
    }

    /* ---------------- servlet style: a filter receives the chain ---------------- */
    interface Filter {
        Response doFilter(Request r, FilterChain chain);
    }

    static final class FilterChain {
        private final List<Filter> filters;
        private final Filter endpoint;
        private int pos = 0;
        final List<String> trace;
        FilterChain(List<Filter> filters, Filter endpoint, List<String> trace) {
            this.filters = filters; this.endpoint = endpoint; this.trace = trace;
        }
        Response next(Request r) {
            if (pos < filters.size()) {
                Filter f = filters.get(pos++);
                trace.add(f.getClass().getSimpleName());
                return f.doFilter(r, this);
            }
            trace.add("Controller");
            return endpoint.doFilter(r, this);
        }
    }

    static final class AuthFilter implements Filter {
        public Response doFilter(Request r, FilterChain chain) {
            if (r.token() == null) return new Response(401, "log in first");   // stop: chain.next not called
            return chain.next(r);
        }
    }

    static final class RateLimitFilter implements Filter {
        private final Map<String, Integer> hits = new HashMap<>();
        private final int limit;
        RateLimitFilter(int limit) { this.limit = limit; }
        public Response doFilter(Request r, FilterChain chain) {
            int n = hits.merge(r.clientIp(), 1, Integer::sum);
            if (n > limit) return new Response(429, "slow down");
            return chain.next(r);
        }
    }

    static final class ValidationFilter implements Filter {
        public Response doFilter(Request r, FilterChain chain) {
            if (r.body().isBlank()) return new Response(400, "empty body");
            return chain.next(r);
        }
    }

    /* a filter can also work after the rest of the chain has answered */
    static final class TimingFilter implements Filter {
        final List<String> log = new ArrayList<>();
        public Response doFilter(Request r, FilterChain chain) {
            Response res = chain.next(r);                       // everything after me runs here
            log.add("answered " + res.status());
            return res;
        }
    }

    /* the bug: forgets to call chain.next, so the request silently goes nowhere */
    static final class ForgetfulFilter implements Filter {
        public Response doFilter(Request r, FilterChain chain) {
            return new Response(200, "");                       // no error, no order
        }
    }

    static final Filter CONTROLLER = (r, chain) -> new Response(201, "order created");

    static Response send(List<Filter> filters, Request r, List<String> trace) {
        return new FilterChain(filters, CONTROLLER, trace).next(r);   // a fresh chain per request
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before
        Map<String, Integer> hits = new HashMap<>();
        assert handleBefore(new Request(null, "1.1.1.1", "{}"), hits).status() == 401;
        assert handleBefore(new Request("t", "1.1.1.1", "{}"), hits).status() == 201;

        // GoF style
        Handler gof = new AuthHandler();
        gof.then(new CreateOrderHandler());
        assert gof.handle(new Request(null, "x", "{}")).status() == 401;
        assert gof.handle(new Request("t", "x", "{}")).status() == 201;

        // servlet style: each request stops at the first filter that answers
        TimingFilter timing = new TimingFilter();
        RateLimitFilter limit = new RateLimitFilter(2);
        List<Filter> filters = List.of(timing, new AuthFilter(), limit, new ValidationFilter());

        List<String> t1 = new ArrayList<>();
        assert send(filters, new Request(null, "9.9.9.9", "{}"), t1).status() == 401;
        assert t1.equals(List.of("TimingFilter", "AuthFilter"));             // stopped at auth

        List<String> t2 = new ArrayList<>();
        assert send(filters, new Request("t", "9.9.9.9", " "), t2).status() == 400;
        assert t2.equals(List.of("TimingFilter", "AuthFilter", "RateLimitFilter", "ValidationFilter"));

        List<String> t3 = new ArrayList<>();
        assert send(filters, new Request("t", "9.9.9.9", "{\"sku\":\"tea\"}"), t3).status() == 201;
        assert t3.get(t3.size() - 1).equals("Controller");                   // went all the way

        List<String> t4 = new ArrayList<>();
        assert send(filters, new Request("t", "9.9.9.9", "{}"), t4).status() == 429;   // third hit
        assert !t4.contains("ValidationFilter");

        assert timing.log.equals(List.of("answered 401", "answered 400", "answered 201", "answered 429"));

        // order matters: rate limit before auth also counts anonymous callers
        RateLimitFilter early = new RateLimitFilter(1);
        List<Filter> limitFirst = List.of(early, new AuthFilter());
        send(limitFirst, new Request(null, "5.5.5.5", "{}"), new ArrayList<>());
        assert send(limitFirst, new Request("t", "5.5.5.5", "{}"), new ArrayList<>()).status() == 429;

        // the forgetful filter: 200 with an empty body, and the controller never ran
        List<String> t5 = new ArrayList<>();
        Response r5 = send(List.of(new AuthFilter(), new ForgetfulFilter()), new Request("t", "x", "{}"), t5);
        assert r5.status() == 200 && r5.text().isEmpty() && !t5.contains("Controller");

        System.out.println("no token: TimingFilter -> AuthFilter -> 401, stopped");
        System.out.println("blank body: stopped at ValidationFilter with 400");
        System.out.println("good request: every filter, then Controller -> 201");
        System.out.println("third request from one IP: RateLimitFilter -> 429");
        System.out.println("a filter that never calls chain.next: 200, empty, no order");
        System.out.println("Chain: OK");
    }
}
