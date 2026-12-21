import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/* Page 07 · Structural patterns: adapter.
   The shop's checkout wants one small interface, PaymentGateway.pay(orderId, paise).
   AcmePay's SDK (made up, but shaped like real payment SDKs) wants a map of parameters,
   an amount in rupees as a decimal string, and throws a checked exception.
   Before        every caller talks to the SDK and converts units itself; one forgets, and
                 charges 100 times too much.
   Object        AcmePayAdapter implements PaymentGateway and holds an SDK object.
   adapter
   Class         AcmePayClassAdapter extends the SDK class and implements PaymentGateway.
   adapter       It works, but it exposes every SDK method and is tied to one SDK class.
   A second provider (ZetaPay) gets its own adapter; Checkout does not change.
   JDK:          Arrays.asList (an array seen as a List), InputStreamReader (bytes seen as chars).
   main() asserts each claim the page makes. */
public class Adapters {

    /* ---------------- the interface our code wants (the "target") ---------------- */
    record PaymentResult(boolean ok, String reference, String error) {
        static PaymentResult paid(String ref) { return new PaymentResult(true, ref, null); }
        static PaymentResult failed(String why) { return new PaymentResult(false, null, why); }
    }

    interface PaymentGateway {
        PaymentResult pay(String orderId, long paise);
    }

    /* ---------------- a third-party SDK we cannot edit (the "adaptee") ---------------- */
    static class AcmePaySdk {
        static final class AcmeException extends Exception {
            AcmeException(String m) { super(m); }
        }

        record ChargeResponse(String id, String status, long amountChargedPaise) {}

        final List<String> log = new ArrayList<>();
        boolean networkDown;
        private int next = 1;

        /* amount: rupees as a decimal string, "499.00"; status: "succeeded" or "declined" */
        public ChargeResponse createCharge(Map<String, String> params) throws AcmeException {
            if (networkDown) throw new AcmeException("connection reset");
            String amount = params.get("amount");
            if (amount == null || !params.containsKey("currency")) throw new AcmeException("missing parameter");
            long paise = Math.round(Double.parseDouble(amount) * 100);
            log.add("charge " + amount + " " + params.get("currency"));
            String status = paise > 5_000_000 ? "declined" : "succeeded";  // the sandbox declines above 50,000 rupees
            return new ChargeResponse("acme_ch_" + next++, status, paise);
        }

        public void deleteAllCustomers() { log.add("deleted every customer"); }  // a method checkout must never call
    }

    /* ---------------- before: every caller converts for itself ---------------- */
    static long checkoutBefore(AcmePaySdk sdk, long paise) throws AcmePaySdk.AcmeException {
        Map<String, String> p = new HashMap<>();
        p.put("amount", String.format(Locale.ROOT, "%d.%02d", paise / 100, paise % 100));
        p.put("currency", "INR");
        return sdk.createCharge(p).amountChargedPaise();
    }

    static long renewSubscriptionBefore(AcmePaySdk sdk, long paise) throws AcmePaySdk.AcmeException {
        Map<String, String> p = new HashMap<>();
        p.put("amount", String.valueOf(paise));            // bug: paise sent where rupees are expected
        p.put("currency", "INR");
        return sdk.createCharge(p).amountChargedPaise();
    }

    /* ---------------- object adapter: implements the target, holds the adaptee ---------------- */
    static final class AcmePayAdapter implements PaymentGateway {
        private final AcmePaySdk sdk;

        AcmePayAdapter(AcmePaySdk sdk) { this.sdk = sdk; }

        @Override
        public PaymentResult pay(String orderId, long paise) {
            Map<String, String> params = new HashMap<>();
            params.put("amount", String.format(Locale.ROOT, "%d.%02d", paise / 100, paise % 100));
            params.put("currency", "INR");
            params.put("metadata[order_id]", orderId);
            try {
                AcmePaySdk.ChargeResponse r = sdk.createCharge(params);
                return r.status().equals("succeeded")
                        ? PaymentResult.paid(r.id())
                        : PaymentResult.failed("declined");
            } catch (AcmePaySdk.AcmeException e) {
                return PaymentResult.failed("acme: " + e.getMessage());
            }
        }
    }

    /* ---------------- class adapter: extends the adaptee, implements the target ---------------- */
    static final class AcmePayClassAdapter extends AcmePaySdk implements PaymentGateway {
        @Override
        public PaymentResult pay(String orderId, long paise) {
            Map<String, String> params = new HashMap<>();
            params.put("amount", String.format(Locale.ROOT, "%d.%02d", paise / 100, paise % 100));
            params.put("currency", "INR");
            try {
                ChargeResponse r = createCharge(params);           // inherited, called on this
                return r.status().equals("succeeded") ? PaymentResult.paid(r.id()) : PaymentResult.failed("declined");
            } catch (AcmeException e) {
                return PaymentResult.failed("acme: " + e.getMessage());
            }
        }
    }

    /* ---------------- a second provider with yet another shape ---------------- */
    static final class ZetaClient {
        int calls;

        /* Zeta wants the amount in paise as an int, and answers with a code: 0 means ok */
        int submit(int minorUnits, String reference) {
            calls++;
            return minorUnits > 0 ? 0 : 41;
        }
    }

    static final class ZetaAdapter implements PaymentGateway {
        private final ZetaClient zeta;

        ZetaAdapter(ZetaClient zeta) { this.zeta = zeta; }

        @Override
        public PaymentResult pay(String orderId, long paise) {
            int code = zeta.submit(Math.toIntExact(paise), orderId);
            return code == 0 ? PaymentResult.paid("zeta-" + orderId) : PaymentResult.failed("zeta code " + code);
        }
    }

    /* ---------------- the client: knows only PaymentGateway ---------------- */
    static final class Checkout {
        private final PaymentGateway gateway;

        Checkout(PaymentGateway gateway) { this.gateway = gateway; }

        String placeOrder(String orderId, long paise) {
            PaymentResult r = gateway.pay(orderId, paise);
            return r.ok() ? "PAID " + r.reference() : "FAILED " + r.error();
        }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: two callers convert units by hand, and they disagree
        AcmePaySdk raw = new AcmePaySdk();
        assert checkoutBefore(raw, 49_900) == 49_900;                    // 499.00 rupees: right
        assert renewSubscriptionBefore(raw, 49_900) == 4_990_000;        // 49,900 rupees: 100 times too much
        assert raw.log.get(1).equals("charge 49900 INR");

        // object adapter
        AcmePaySdk sdk = new AcmePaySdk();
        Checkout shop = new Checkout(new AcmePayAdapter(sdk));
        assert shop.placeOrder("O-1", 49_900).equals("PAID acme_ch_1");
        assert sdk.log.get(0).equals("charge 499.00 INR");
        assert shop.placeOrder("O-2", 6_000_000).equals("FAILED declined");
        sdk.networkDown = true;
        assert shop.placeOrder("O-3", 100).equals("FAILED acme: connection reset");   // checked exception became a result

        // class adapter: works the same, but it IS an SDK, so every SDK method leaks through
        AcmePayClassAdapter ca = new AcmePayClassAdapter();
        assert new Checkout(ca).placeOrder("O-4", 5).equals("PAID acme_ch_1");
        assert ca.log.get(0).equals("charge 0.05 INR");
        assert ca instanceof AcmePaySdk;
        ca.deleteAllCustomers();                                          // compiles: the adapter exposes it
        assert ca.log.get(1).equals("deleted every customer");

        // swap the provider: Checkout is not edited
        ZetaClient zeta = new ZetaClient();
        assert new Checkout(new ZetaAdapter(zeta)).placeOrder("O-5", 49_900).equals("PAID zeta-O-5");
        assert new Checkout(new ZetaAdapter(zeta)).placeOrder("O-6", 0).equals("FAILED zeta code 41");
        assert zeta.calls == 2;

        // JDK adapter 1: Arrays.asList shows an array through the List interface (a view, not a copy)
        String[] arr = {"tea", "mug"};
        List<String> view = Arrays.asList(arr);
        view.set(0, "cup");
        assert arr[0].equals("cup");                                      // writes go through to the array
        boolean addFailed = false;
        try { view.add("pot"); } catch (UnsupportedOperationException e) { addFailed = true; }
        assert addFailed;                                                 // an array cannot grow

        // JDK adapter 2: InputStreamReader turns a stream of bytes into a stream of characters
        byte[] bytes = "é".getBytes(StandardCharsets.UTF_8);
        assert bytes.length == 2;
        try (Reader r = new InputStreamReader(new ByteArrayInputStream(bytes), StandardCharsets.UTF_8)) {
            assert r.read() == 'é';                                       // two bytes in, one char out
            assert r.read() == -1;
        } catch (IOException e) {
            throw new AssertionError(e);
        }

        System.out.println("before: renewal charged 49900 rupees instead of 499");
        System.out.println("object adapter: PAID acme_ch_1, declines and exceptions become results");
        System.out.println("class adapter: works, but deleteAllCustomers() is reachable through it");
        System.out.println("ZetaAdapter: same Checkout, different provider");
        System.out.println("Arrays.asList writes through, cannot add; InputStreamReader: 2 bytes -> 1 char");
        System.out.println("Adapters: OK");
    }
}
