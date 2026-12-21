import java.util.HashMap;
import java.util.Map;

/* Page 06 · Creational patterns: abstract factory.
   A shop takes payments through one provider at a time. Each provider needs three objects that
   must come from the same provider: a Charger, a Refunder and a WebhookVerifier. AcmePay and
   ZetaPay are made-up providers; their ids and signatures are toy formats.
   Before   the three objects are created one by one, and nothing stops a mixed set:
            an Acme charger with a Zeta refunder compiles, and fails at the first refund.
   After    PaymentProvider is the abstract factory: one object that makes the whole matching family.
            The shop picks the provider once; every object it then asks for belongs together.
   main() asserts that the mixed set fails, that each family works, and that a new provider is
   one new factory class. */
public class AbstractFactory {

    /* ---------------- the products: three kinds, each with one class per provider ---------------- */
    interface Charger { String charge(String orderId, long rupees); }

    interface Refunder { long refund(String chargeId, long rupees); }

    interface WebhookVerifier { boolean verify(String payload, String signature); }

    static final class AcmeCharger implements Charger {
        private int n;
        public String charge(String orderId, long rupees) { return "acme_ch_" + (++n); }
    }

    static final class AcmeRefunder implements Refunder {
        public long refund(String chargeId, long rupees) {
            if (!chargeId.startsWith("acme_ch_")) throw new IllegalArgumentException("Acme: unknown charge " + chargeId);
            return rupees;
        }
    }

    static final class AcmeVerifier implements WebhookVerifier {
        public boolean verify(String payload, String signature) { return signature.equals("acme:" + payload.length()); }
    }

    static final class ZetaCharger implements Charger {
        private int n;
        public String charge(String orderId, long rupees) { return "zt-" + orderId + "-" + (++n); }
    }

    static final class ZetaRefunder implements Refunder {
        public long refund(String chargeId, long rupees) {
            if (!chargeId.startsWith("zt-")) throw new IllegalArgumentException("Zeta: unknown charge " + chargeId);
            return rupees;
        }
    }

    static final class ZetaVerifier implements WebhookVerifier {
        public boolean verify(String payload, String signature) { return signature.equals("zeta:" + payload.hashCode()); }
    }

    /* ---------------- before: three separate choices, free to disagree ---------------- */
    static final class ShopBefore {
        final Charger charger;
        final Refunder refunder;
        ShopBefore(Charger charger, Refunder refunder) { this.charger = charger; this.refunder = refunder; }
    }

    /* ---------------- after: the abstract factory ---------------- */
    interface PaymentProvider {
        Charger charger();
        Refunder refunder();
        WebhookVerifier webhookVerifier();
    }

    static final class AcmeProvider implements PaymentProvider {
        public Charger charger() { return new AcmeCharger(); }
        public Refunder refunder() { return new AcmeRefunder(); }
        public WebhookVerifier webhookVerifier() { return new AcmeVerifier(); }
    }

    static final class ZetaProvider implements PaymentProvider {
        public Charger charger() { return new ZetaCharger(); }
        public Refunder refunder() { return new ZetaRefunder(); }
        public WebhookVerifier webhookVerifier() { return new ZetaVerifier(); }
    }

    /* The shop sees only the interfaces. It cannot end up with a mixed set. */
    static final class Shop {
        private final Charger charger;
        private final Refunder refunder;
        private final WebhookVerifier verifier;

        Shop(PaymentProvider provider) {
            this.charger = provider.charger();
            this.refunder = provider.refunder();
            this.verifier = provider.webhookVerifier();
        }

        long chargeThenRefund(String orderId, long rupees, long back) {
            String id = charger.charge(orderId, rupees);
            return refunder.refund(id, back);
        }

        boolean webhookOk(String payload, String signature) { return verifier.verify(payload, signature); }
    }

    /* Choosing the family is itself a small simple factory, done once at start-up. */
    static PaymentProvider providerFor(String name) {
        return switch (name) {
            case "acme" -> new AcmeProvider();
            case "zeta" -> new ZetaProvider();
            default -> throw new IllegalArgumentException("unknown provider " + name);
        };
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Before: a mixed set compiles, and breaks at the first refund.
        ShopBefore mixed = new ShopBefore(new AcmeCharger(), new ZetaRefunder());
        String acmeId = mixed.charger.charge("O-1", 500);
        assert acmeId.equals("acme_ch_1");
        assert throwsOn(() -> mixed.refunder.refund(acmeId, 200));

        // After: one choice, a matching family.
        Map<String, Shop> shops = new HashMap<>();
        for (String name : new String[] {"acme", "zeta"}) shops.put(name, new Shop(providerFor(name)));
        assert shops.get("acme").chargeThenRefund("O-1", 500, 200) == 200;
        assert shops.get("zeta").chargeThenRefund("O-1", 500, 200) == 200;
        assert shops.get("acme").webhookOk("paid", "acme:4");
        assert !shops.get("zeta").webhookOk("paid", "acme:4");                 // each verifier knows its own format
        assert shops.get("zeta").webhookOk("paid", "zeta:" + "paid".hashCode());
        assert throwsOn(() -> providerFor("omega"));

        // A third provider is one new factory plus its three products; Shop is not opened.
        PaymentProvider test = new PaymentProvider() {                         // a test family, inline
            public Charger charger() { return (o, r) -> "t-1"; }
            public Refunder refunder() { return (c, r) -> r; }
            public WebhookVerifier webhookVerifier() { return (p, s) -> true; }
        };
        assert new Shop(test).chargeThenRefund("O-9", 100, 100) == 100;

        System.out.println("before: Acme charger + Zeta refunder fails at the first refund");
        System.out.println("after: each provider makes a matching charger, refunder and verifier");
        System.out.println("AbstractFactory: OK");
    }
}
