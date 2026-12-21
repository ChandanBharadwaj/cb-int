import java.util.ArrayList;
import java.util.List;

/* Page 07 · Structural patterns: bridge.
   The shop sends three kinds of notification (an alert, a reminder, a promotion) over three
   channels (email, SMS, push). The two lists grow for different reasons and at different times.
   Before        one subclass per pair: AlertEmail, AlertSms, ... 3 x 3 = 9 classes, and a
                 fourth channel means 3 more classes (one per notification type).
   Bridge        Notification (the "abstraction": what to say) holds a Channel (the
                 "implementor": how to deliver it). 3 + 3 = 6 classes; Slack is 1 more class.
   main() asserts each claim the page makes. */
public class Bridge {

    /* ---------------- before: one class per (type, channel) pair ---------------- */
    abstract static class OldNotification {
        final List<String> outbox;
        OldNotification(List<String> outbox) { this.outbox = outbox; }
        abstract void send(String to);
    }

    static final class AlertEmail extends OldNotification {
        AlertEmail(List<String> o) { super(o); }
        void send(String to) { outbox.add("email " + to + ": [ALERT] Your card was used abroad"); }
    }

    static final class AlertSms extends OldNotification {
        AlertSms(List<String> o) { super(o); }
        void send(String to) { outbox.add("sms " + to + ": [ALERT] Your card was used abroad"); }   // the alert text, copied
    }
    // ... AlertPush, ReminderEmail, ReminderSms, ReminderPush, PromoEmail, PromoSms, PromoPush

    static int classesWithSubclassing(int types, int channels) { return types * channels; }
    static int classesWithBridge(int types, int channels) { return types + channels; }

    /* ---------------- bridge: the "how" side ---------------- */
    interface Channel {
        void deliver(String to, String text);
    }

    static final class EmailChannel implements Channel {
        final List<String> outbox;
        EmailChannel(List<String> outbox) { this.outbox = outbox; }
        public void deliver(String to, String text) { outbox.add("email " + to + ": " + text); }
    }

    static final class SmsChannel implements Channel {
        static final int LIMIT = 40;                          // real SMS allows 160; small here to show the rule
        final List<String> outbox;
        SmsChannel(List<String> outbox) { this.outbox = outbox; }
        public void deliver(String to, String text) {
            String body = text.length() <= LIMIT ? text : text.substring(0, LIMIT - 3) + "...";
            outbox.add("sms " + to + ": " + body);
        }
    }

    static final class PushChannel implements Channel {
        final List<String> outbox;
        PushChannel(List<String> outbox) { this.outbox = outbox; }
        public void deliver(String to, String text) { outbox.add("push " + to + ": " + text); }
    }

    /* ---------------- bridge: the "what" side, holding a Channel ---------------- */
    abstract static class Notification {
        protected final Channel channel;                      // the bridge: one reference

        Notification(Channel channel) { this.channel = channel; }

        abstract String compose();

        final void send(String to) { channel.deliver(to, compose()); }
    }

    static final class Alert extends Notification {
        private final String what;
        Alert(Channel c, String what) { super(c); this.what = what; }
        String compose() { return "[ALERT] " + what; }
    }

    static final class Reminder extends Notification {
        private final String task, when;
        Reminder(Channel c, String task, String when) { super(c); this.task = task; this.when = when; }
        String compose() { return "Reminder: " + task + " at " + when; }
    }

    static final class Promo extends Notification {
        private final int percent;
        Promo(Channel c, int percent) { super(c); this.percent = percent; }
        String compose() { return percent + "% off everything this weekend only, use code SAVE" + percent; }
    }

    /* Added later: a new channel is one class. No notification class is opened. */
    static final class SlackChannel implements Channel {
        final List<String> outbox;
        SlackChannel(List<String> outbox) { this.outbox = outbox; }
        public void deliver(String to, String text) { outbox.add("slack #" + to + ": " + text); }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: the alert text lives in two classes already
        List<String> old = new ArrayList<>();
        new AlertEmail(old).send("asha@x.in");
        new AlertSms(old).send("98450");
        assert old.get(1).equals("sms 98450: [ALERT] Your card was used abroad");
        assert classesWithSubclassing(3, 3) == 9 && classesWithBridge(3, 3) == 6;
        assert classesWithSubclassing(3, 4) - classesWithSubclassing(3, 3) == 3;   // a 4th channel: 3 new classes
        assert classesWithBridge(3, 4) - classesWithBridge(3, 3) == 1;             // with a bridge: 1
        assert classesWithSubclassing(5, 6) == 30 && classesWithBridge(5, 6) == 11;

        // bridge: any notification on any channel, chosen at run time
        List<String> out = new ArrayList<>();
        Channel email = new EmailChannel(out), sms = new SmsChannel(out), push = new PushChannel(out);
        new Alert(sms, "Your card was used abroad").send("98450");
        new Reminder(email, "Pay rent", "9am").send("asha@x.in");
        new Promo(sms, 20).send("98450");
        new Promo(push, 20).send("device-7");
        assert out.get(0).equals("sms 98450: [ALERT] Your card was used abroad");
        assert out.get(1).equals("email asha@x.in: Reminder: Pay rent at 9am");
        assert out.get(2).equals("sms 98450: 20% off everything this weekend only,...");   // the SMS rule, in one place
        assert out.get(2).length() - "sms 98450: ".length() == SmsChannel.LIMIT;
        assert out.get(3).startsWith("push device-7: 20% off everything this weekend only, use code SAVE20");

        // a new channel works with every existing notification type
        Channel slack = new SlackChannel(out);
        new Alert(slack, "Deploy failed").send("ops");
        new Reminder(slack, "Stand-up", "10am").send("team");
        assert out.get(4).equals("slack #ops: [ALERT] Deploy failed");
        assert out.get(5).equals("slack #team: Reminder: Stand-up at 10am");

        System.out.println("subclassing: 3 types x 3 channels = 9 classes, a 4th channel adds 3");
        System.out.println("bridge: 3 + 3 = 6 classes, Slack adds 1");
        System.out.println("Bridge: OK");
    }
}
