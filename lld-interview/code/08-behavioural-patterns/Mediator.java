import java.util.ArrayList;
import java.util.List;

/* Page 08 · Behavioural patterns: mediator.
   A checkout form has four parts: an address field, a payment picker, a coupon box and a
   Pay button. Rules: Pay is enabled only with a valid address and a payment method; cash on
   delivery (COD) cannot use a coupon, so picking COD clears and locks the coupon box; the
   total shown changes with the coupon.
   Before        each part holds references to the others and updates them itself:
                 4 parts can need up to 4*3/2 = 6 links, n parts n(n-1)/2.
   Mediator      each part knows only the form; it reports "I changed" and the form, the
                 one place with the rules, updates the others. n parts, n links.
   Chat room     the classic second example: users send to the room, the room delivers.
   main() asserts each claim the page makes. */
public class Mediator {

    static int linksDirect(int n) { return n * (n - 1) / 2; }
    static int linksWithMediator(int n) { return n; }

    /* ---------------- before: the parts call each other ---------------- */
    static final class PayButtonB { boolean enabled; }
    static final class CouponBoxB { String code = ""; boolean locked; }
    static final class PaymentPickerB {
        String method = "";
        CouponBoxB coupon; PayButtonB pay; AddressFieldB address;   // knows three others
        void pick(String m) {
            method = m;
            if (m.equals("COD")) { coupon.code = ""; coupon.locked = true; } else coupon.locked = false;
            pay.enabled = address.valid() && !method.isEmpty();     // the Pay rule, copy 1
        }
    }
    static final class AddressFieldB {
        String text = "";
        PayButtonB pay; PaymentPickerB payment;                    // knows two others
        boolean valid() { return text.length() >= 10; }
        void type(String t) {
            text = t;
            pay.enabled = valid() && !payment.method.isEmpty();     // the Pay rule, copy 2
        }
    }

    /* ---------------- mediator ---------------- */
    interface FormMediator { void changed(Component sender); }

    abstract static class Component {
        protected final FormMediator form;
        Component(FormMediator form) { this.form = form; }
    }

    static final class AddressField extends Component {
        String text = "";
        AddressField(FormMediator f) { super(f); }
        void type(String t) { text = t; form.changed(this); }      // tells the form, nobody else
        boolean valid() { return text.length() >= 10; }
    }

    static final class PaymentPicker extends Component {
        String method = "";
        PaymentPicker(FormMediator f) { super(f); }
        void pick(String m) { method = m; form.changed(this); }
    }

    static final class CouponBox extends Component {
        String code = ""; boolean locked;
        CouponBox(FormMediator f) { super(f); }
        void enter(String c) { if (locked) return; code = c; form.changed(this); }
    }

    static final class PayButton extends Component {
        boolean enabled;
        PayButton(FormMediator f) { super(f); }
    }

    /* the mediator: the only class that knows the rules between the parts */
    static final class CheckoutForm implements FormMediator {
        final AddressField address = new AddressField(this);
        final PaymentPicker payment = new PaymentPicker(this);
        final CouponBox coupon = new CouponBox(this);
        final PayButton pay = new PayButton(this);
        final long subtotal;
        long total;
        final List<String> trace = new ArrayList<>();
        CheckoutForm(long subtotal) { this.subtotal = subtotal; this.total = subtotal; }

        @Override
        public void changed(Component sender) {
            trace.add(sender.getClass().getSimpleName());
            if (sender == payment) {
                coupon.locked = payment.method.equals("COD");
                if (coupon.locked) coupon.code = "";
            }
            total = coupon.code.equals("SAVE10") ? subtotal * 90 / 100 : subtotal;
            pay.enabled = address.valid() && !payment.method.isEmpty();   // the Pay rule, once
        }
    }

    /* ---------------- the classic second example: a chat room ---------------- */
    static final class ChatRoom {
        private final List<User> users = new ArrayList<>();
        void join(User u) { users.add(u); }
        void send(User from, String text) {
            for (User u : users) if (u != from) u.inbox.add(from.name + ": " + text);
        }
    }
    static final class User {
        final String name; final ChatRoom room; final List<String> inbox = new ArrayList<>();
        User(String name, ChatRoom room) { this.name = name; this.room = room; room.join(this); }
        void say(String text) { room.send(this, text); }           // knows the room, not the users
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert linksDirect(4) == 6 && linksWithMediator(4) == 4;
        assert linksDirect(10) == 45 && linksWithMediator(10) == 10;

        // before: works, but the Pay rule is copied and every part knows the others
        PayButtonB pb = new PayButtonB(); CouponBoxB cb = new CouponBoxB();
        PaymentPickerB pp = new PaymentPickerB(); AddressFieldB af = new AddressFieldB();
        pp.coupon = cb; pp.pay = pb; pp.address = af; af.pay = pb; af.payment = pp;
        af.type("12 MG Road, Pune");
        assert !pb.enabled;
        pp.pick("CARD");
        assert pb.enabled;

        // mediator
        CheckoutForm f = new CheckoutForm(100_000);
        f.coupon.enter("SAVE10");
        assert f.total == 90_000 && !f.pay.enabled;
        f.address.type("12 MG Road, Pune");
        assert !f.pay.enabled;                                   // no payment method yet
        f.payment.pick("CARD");
        assert f.pay.enabled && f.total == 90_000;
        f.payment.pick("COD");                                   // COD: coupon cleared and locked
        assert f.coupon.locked && f.coupon.code.isEmpty() && f.total == 100_000;
        f.coupon.enter("SAVE10");                                // ignored while locked
        assert f.total == 100_000;
        f.address.type("short");
        assert !f.pay.enabled;
        assert f.trace.equals(List.of("CouponBox", "AddressField", "PaymentPicker", "PaymentPicker", "AddressField"));

        // chat room
        ChatRoom room = new ChatRoom();
        User asha = new User("asha", room), ravi = new User("ravi", room), meera = new User("meera", room);
        asha.say("lunch?");
        assert ravi.inbox.equals(List.of("asha: lunch?")) && meera.inbox.equals(List.of("asha: lunch?"));
        assert asha.inbox.isEmpty();

        System.out.println("links: 4 parts direct 6, with a mediator 4; 10 parts 45 vs 10");
        System.out.println("form: SAVE10 -> 90000; COD clears and locks the coupon; Pay needs address + method");
        System.out.println("chat: asha's message reached ravi and meera through the room");
        System.out.println("Mediator: OK");
    }
}
