import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Consumer;

/* Page 12 · Contracts, errors, extensibility and testing: extension points for the wallet.
   "Add a new X: which classes change?" is the test of a design.
   - SwitchNotifier     BEFORE: one switch on the channel name in send() and another in cost().
                        Adding WhatsApp edits this class in two places.
   - Channel + ChannelRegistry
                        AFTER (open point): each channel is a class behind one interface; a registry
                        maps a name to a channel. Adding WhatsApp = one new class + one register line
                        in the composition root. Nothing that exists is edited.
   - PaymentMethod      CLOSED point: a sealed interface with an exhaustive switch. Adding NetBanking
                        makes the compiler list every switch that must handle it. Right when the set of
                        kinds is fixed and the operations change more often.
   - TransferHooks      events as an extension point: listeners subscribe to "transfer done".
   main() asserts the behaviour of all four and counts what each change touches. */
public class NotificationChannels {

    record Receipt(String user, long paise) {
        Receipt {
            Objects.requireNonNull(user, "user");
            if (paise <= 0) throw new IllegalArgumentException("receipt amount must be positive");
        }
        String text() { return String.format("You sent Rs %d.%02d", paise / 100, paise % 100); }
    }

    /* ---------------- before: a switch per operation ---------------- */
    static final class SwitchNotifier {
        final List<String> sent = new ArrayList<>();
        void send(String channel, Receipt r) {
            switch (channel) {
                case "email" -> sent.add("email to " + r.user() + "@mail: " + r.text());
                case "sms"   -> sent.add("sms to " + r.user() + ": " + r.text());
                default      -> throw new IllegalArgumentException("unknown channel " + channel);
            }
        }
        long costPaise(String channel) {          // a second switch on the same names
            return switch (channel) {
                case "email" -> 0;
                case "sms"   -> 25;
                default      -> throw new IllegalArgumentException("unknown channel " + channel);
            };
        }
    }

    /* ---------------- after: an open extension point ---------------- */
    interface Channel {
        String name();
        String send(Receipt r);                    // returns what was delivered, for the demo
        long costPaise();
    }
    static final class EmailChannel implements Channel {
        public String name() { return "email"; }
        public String send(Receipt r) { return "email to " + r.user() + "@mail: " + r.text(); }
        public long costPaise() { return 0; }
    }
    static final class SmsChannel implements Channel {
        public String name() { return "sms"; }
        public String send(Receipt r) { return "sms to " + r.user() + ": " + r.text(); }
        public long costPaise() { return 25; }
    }
    /* the new requirement: one new class, nothing else edited */
    static final class WhatsAppChannel implements Channel {
        public String name() { return "whatsapp"; }
        public String send(Receipt r) { return "whatsapp to " + r.user() + ": " + r.text(); }
        public long costPaise() { return 10; }
    }

    static final class ChannelRegistry {
        private final Map<String, Channel> byName = new LinkedHashMap<>();
        ChannelRegistry register(Channel c) {
            Objects.requireNonNull(c, "channel");
            if (byName.putIfAbsent(c.name(), c) != null)
                throw new IllegalStateException("channel '" + c.name() + "' registered twice");
            return this;
        }
        String send(String name, Receipt r) { return lookup(name).send(r); }
        long costPaise(String name) { return lookup(name).costPaise(); }
        Set<String> names() { return Set.copyOf(byName.keySet()); }
        private Channel lookup(String name) {
            Channel c = byName.get(name);
            if (c == null) throw new IllegalArgumentException("unknown channel '" + name + "'; known: " + byName.keySet());
            return c;
        }
    }

    /* the composition root: the only place that knows the list of channels */
    static ChannelRegistry channels(boolean withWhatsApp) {
        ChannelRegistry reg = new ChannelRegistry().register(new EmailChannel()).register(new SmsChannel());
        if (withWhatsApp) reg.register(new WhatsAppChannel());   // the one added line
        return reg;
    }

    /* ---------------- a closed point: sealed kinds, exhaustive switches ---------------- */
    sealed interface PaymentMethod permits Card, Upi, WalletBalance {}
    record Card(String last4) implements PaymentMethod {}
    record Upi(String vpa) implements PaymentMethod {}
    record WalletBalance() implements PaymentMethod {}

    static long feePaise(PaymentMethod m, long paise) {
        return switch (m) {                         // no default: a new kind breaks the build here
            case Card c -> paise * 2 / 100;          // 2%
            case Upi u -> 0;
            case WalletBalance w -> 0;
        };
    }
    static String label(PaymentMethod m) {
        return switch (m) {
            case Card c -> "card ending " + c.last4();
            case Upi u -> "UPI " + u.vpa();
            case WalletBalance w -> "wallet balance";
        };
    }

    /* ---------------- hooks: events as an extension point ---------------- */
    record TransferDone(String from, String to, long paise) {}
    static final class TransferHooks {
        private final List<Consumer<TransferDone>> listeners = new ArrayList<>();
        void onDone(Consumer<TransferDone> l) { listeners.add(Objects.requireNonNull(l)); }
        void publish(TransferDone e) { for (Consumer<TransferDone> l : listeners) l.accept(e); }
    }

    static void expect(Class<? extends Throwable> type, Runnable r, String part) {
        try { r.run(); } catch (Throwable t) {
            assert type.isInstance(t) && t.getMessage().contains(part) : "unexpected " + t;
            return;
        }
        throw new AssertionError("expected " + type.getSimpleName());
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Receipt r = new Receipt("asha", 25_000);
        assert r.text().equals("You sent Rs 250.00");
        expect(IllegalArgumentException.class, () -> new Receipt("asha", 0), "positive");

        // 1. before: the switch works, but WhatsApp is unknown until this class is edited twice
        SwitchNotifier sw = new SwitchNotifier();
        sw.send("sms", r);
        assert sw.sent.get(0).equals("sms to asha: You sent Rs 250.00") && sw.costPaise("sms") == 25;
        expect(IllegalArgumentException.class, () -> sw.send("whatsapp", r), "unknown channel");
        expect(IllegalArgumentException.class, () -> sw.costPaise("whatsapp"), "unknown channel");
        System.out.println("switch: whatsapp unknown in send() and cost(); 1 class, 2 places to edit");

        // 2. after: the same registry code serves the new channel; only the root adds a line
        ChannelRegistry today = channels(false), tomorrow = channels(true);
        assert today.names().equals(Set.of("email", "sms"));
        expect(IllegalArgumentException.class, () -> today.send("whatsapp", r), "known: [email, sms]");
        assert tomorrow.send("whatsapp", r).equals("whatsapp to asha: You sent Rs 250.00");
        assert tomorrow.costPaise("whatsapp") == 10 && tomorrow.costPaise("email") == 0;
        assert tomorrow.send("email", r).equals("email to asha@mail: You sent Rs 250.00") : "old channels untouched";
        expect(IllegalStateException.class, () -> tomorrow.register(new SmsChannel()), "registered twice");
        System.out.println("registry: whatsapp = 1 new class + 1 register line; registry, email, sms unchanged");

        // 3. closed: the compiler checks every switch over the sealed kinds
        List<PaymentMethod> ms = List.of(new Card("4242"), new Upi("asha@bank"), new WalletBalance());
        long fees = 0;
        for (PaymentMethod m : ms) fees += feePaise(m, 10_000);
        assert fees == 200 : "2% of Rs 100 on the card only";
        assert label(ms.get(1)).equals("UPI asha@bank");
        System.out.println("sealed: 3 kinds, 2 exhaustive switches; a 4th kind is a compile error in both until handled");

        // 4. hooks: new behaviour subscribes; the transfer code does not change
        TransferHooks hooks = new TransferHooks();
        List<String> audit = new ArrayList<>();
        long[] points = {0};
        hooks.onDone(e -> audit.add(e.from() + "->" + e.to() + " " + e.paise()));
        hooks.onDone(e -> points[0] += e.paise() / 10_000);      // 1 point per Rs 100, added later
        hooks.publish(new TransferDone("asha", "ravi", 25_000));
        assert audit.equals(List.of("asha->ravi 25000")) && points[0] == 2;
        System.out.println("hooks: audit and loyalty points both ran for one transfer");
        System.out.println("NotificationChannels: OK");
    }
}
