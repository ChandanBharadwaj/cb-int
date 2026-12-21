import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/* Page 07 · Structural patterns: proxy.
   A proxy has the same interface as the real object and controls access to it.
   Virtual      LazyReport makes the expensive RealReport only when someone first needs it.
   Protection   GuardedPayroll checks the caller's role before every call.
   Caching      CachedExchangeRates answers repeated questions from memory.
   Remote       StockServiceStub turns a method call into a message for another process
                (a fake transport here) and the answer back into a return value.
   Dynamic      java.lang.reflect.Proxy writes the proxy class at run time, for any interface:
                one InvocationHandler times every call of any service.
   main() asserts each claim the page makes. The Spring-style transaction proxy and the
   self-invocation pitfall are in SelfInvocation.java. */
public class Proxies {

    /* ---------------- virtual proxy: create the real object late ---------------- */
    interface Report {
        String title();
        String render();
    }

    static final class RealReport implements Report {
        static int built;                                   // counts expensive constructions
        private final String title;
        private final String body;

        RealReport(String title) {
            built++;
            this.title = title;
            this.body = "rows for " + title;                // imagine a slow database query here
        }

        public String title() { return title; }
        public String render() { return title + ": " + body; }
    }

    static final class LazyReport implements Report {
        private final String title;
        private RealReport real;                            // null until first needed

        LazyReport(String title) { this.title = title; }

        public String title() { return title; }             // cheap: answered without the real object

        public String render() {
            if (real == null) real = new RealReport(title);
            return real.render();
        }
    }

    /* ---------------- protection proxy: check before forwarding ---------------- */
    interface Payroll {
        long salaryOf(String employee);
    }

    static final class RealPayroll implements Payroll {
        public long salaryOf(String employee) { return employee.equals("asha") ? 9_000_000 : 6_500_000; }
    }

    static final class GuardedPayroll implements Payroll {
        private final Payroll real;
        private final Set<String> roles;

        GuardedPayroll(Payroll real, Set<String> roles) {
            this.real = real;
            this.roles = roles;
        }

        public long salaryOf(String employee) {
            if (!roles.contains("HR")) throw new SecurityException("HR role needed");
            return real.salaryOf(employee);
        }
    }

    /* ---------------- caching proxy ---------------- */
    interface ExchangeRates {
        double rate(String from, String to);
    }

    static final class SlowExchangeRates implements ExchangeRates {
        int calls;
        public double rate(String from, String to) { calls++; return from.equals("USD") ? 83.0 : 1.0; }
    }

    static final class CachedExchangeRates implements ExchangeRates {
        private final ExchangeRates real;
        private final Map<String, Double> cache = new HashMap<>();

        CachedExchangeRates(ExchangeRates real) { this.real = real; }

        public double rate(String from, String to) {
            return cache.computeIfAbsent(from + "->" + to, k -> real.rate(from, to));
        }
    }

    /* ---------------- remote proxy: a local stand-in for an object elsewhere ---------------- */
    interface StockService {
        int available(String sku);
    }

    /* The "other process": it only understands text messages. */
    static class StockServer {
        String handle(String message) {
            String[] parts = message.split(" ");
            return parts[0].equals("AVAILABLE") ? (parts[1].equals("tea") ? "OK 12" : "OK 0") : "ERR";
        }
    }

    static final class StockServiceStub implements StockService {
        private final StockServer wire;                     // in real life: a socket or HTTP client
        final List<String> sent = new ArrayList<>();

        StockServiceStub(StockServer wire) { this.wire = wire; }

        public int available(String sku) {
            String request = "AVAILABLE " + sku;
            sent.add(request);
            String reply = wire.handle(request);
            if (!reply.startsWith("OK ")) throw new IllegalStateException("server said " + reply);
            return Integer.parseInt(reply.substring(3));
        }
    }

    /* ---------------- dynamic proxy: one handler, any interface ---------------- */
    static final class TimingHandler implements InvocationHandler {
        private final Object target;
        final List<String> calls = new ArrayList<>();
        final List<Long> micros = new ArrayList<>();

        TimingHandler(Object target) { this.target = target; }

        @Override
        public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            long start = System.nanoTime();
            try {
                return method.invoke(target, args);
            } catch (InvocationTargetException e) {
                throw e.getCause();                         // rethrow what the real method threw
            } finally {
                calls.add(method.getName());
                micros.add((System.nanoTime() - start) / 1_000);
            }
        }
    }

    @SuppressWarnings("unchecked")
    static <T> T timed(Class<T> iface, TimingHandler h) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] {iface}, h);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // virtual proxy: a list of 3 reports builds nothing until one is rendered
        List<Report> reports = List.of(new LazyReport("Jan"), new LazyReport("Feb"), new LazyReport("Mar"));
        for (Report r : reports) assert !r.title().isEmpty();
        assert RealReport.built == 0;
        assert reports.get(1).render().equals("Feb: rows for Feb");
        reports.get(1).render();
        assert RealReport.built == 1;                                  // built once, on first use

        // protection proxy
        Payroll forHr = new GuardedPayroll(new RealPayroll(), Set.of("HR"));
        Payroll forDev = new GuardedPayroll(new RealPayroll(), Set.of("DEV"));
        assert forHr.salaryOf("asha") == 9_000_000;
        boolean refused = false;
        try { forDev.salaryOf("asha"); } catch (SecurityException e) { refused = true; }
        assert refused;

        // caching proxy
        SlowExchangeRates slow = new SlowExchangeRates();
        ExchangeRates rates = new CachedExchangeRates(slow);
        for (int i = 0; i < 5; i++) assert rates.rate("USD", "INR") == 83.0;
        assert slow.calls == 1;

        // remote proxy: the caller sees a method; the stub sends a message
        StockServiceStub stock = new StockServiceStub(new StockServer());
        assert stock.available("tea") == 12;
        assert stock.sent.equals(List.of("AVAILABLE tea"));

        // dynamic proxy: one handler wraps two unrelated interfaces
        TimingHandler h1 = new TimingHandler(new RealPayroll());
        Payroll timedPayroll = timed(Payroll.class, h1);
        assert timedPayroll.salaryOf("ravi") == 6_500_000;
        TimingHandler h2 = new TimingHandler(slow);
        ExchangeRates timedRates = timed(ExchangeRates.class, h2);
        assert timedRates.rate("EUR", "INR") == 1.0;
        assert h1.calls.equals(List.of("salaryOf")) && h2.calls.equals(List.of("rate"));

        // what the generated class is, and what it is not
        Class<?> pc = timedPayroll.getClass();
        assert Proxy.isProxyClass(pc);
        assert pc.getSuperclass() == Proxy.class;                      // it extends Proxy...
        assert timedPayroll instanceof Payroll;                        // ...and implements the interface
        assert !(((Object) timedPayroll) instanceof RealPayroll);      // but it is not the real class
        boolean castFailed = false;
        try { RealPayroll rp = (RealPayroll) (Object) timedPayroll; } catch (ClassCastException e) { castFailed = true; }
        assert castFailed;
        boolean classRefused = false;
        try {
            Proxy.newProxyInstance(Proxies.class.getClassLoader(), new Class<?>[] {RealPayroll.class}, h1);
        } catch (IllegalArgumentException e) {
            classRefused = e.getMessage().contains("is not an interface");
        }
        assert classRefused;                                           // JDK proxies need an interface

        // exceptions from the real method come through unchanged
        TimingHandler h3 = new TimingHandler(new StockServiceStub(new StockServer() {
            @Override String handle(String m) { return "ERR"; }
        }));
        StockService broken = timed(StockService.class, h3);
        boolean sameException = false;
        try { broken.available("tea"); } catch (IllegalStateException e) { sameException = e.getMessage().equals("server said ERR"); }
        assert sameException;

        System.out.println("virtual: 3 reports listed, 1 built");
        System.out.println("protection: DEV refused, HR allowed");
        System.out.println("caching: 5 questions, 1 slow call");
        System.out.println("remote: available(tea) sent \"AVAILABLE tea\"");
        System.out.println("dynamic: " + pc.getSimpleName() + " extends Proxy, implements Payroll, is not a RealPayroll");
        System.out.println("Proxies: OK");
    }
}
