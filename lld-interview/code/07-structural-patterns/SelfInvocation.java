import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.List;

/* Page 07 · Structural patterns: how a Spring-style @Transactional proxy works, and why a call
   from inside the same object skips it. No Spring here: a tiny container does what Spring's
   proxy-based AOP does, with the JDK's java.lang.reflect.Proxy.
   @Tx              our stand-in for @Transactional.
   TxManager        begin / commit / rollback; writes made inside a transaction are kept in a
                    buffer and only reach the "table" on commit.
   TxHandler        the proxy's InvocationHandler: if the target's method has @Tx, wrap the
                    call in begin ... commit, or rollback on an exception.
   OrderServiceImpl placeOrder() (no @Tx) calls this.saveOrder() (@Tx). The call on `this`
                    goes straight to the real object, so no transaction starts.
   SubclassProxy    a hand-written subclass that delegates to a separate target object, the way
                    Spring's CGLIB proxies do; self-invocation skips it too.
   Fixes            move the @Tx method to another bean, or call it through an injected
                    reference to the proxy ("self").
   main() asserts every claim. */
public class SelfInvocation {

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    @interface Tx {}

    /* ---------------- a toy transaction manager and table ---------------- */
    static final class TxManager {
        final List<String> table = new ArrayList<>();       // committed rows
        final List<String> events = new ArrayList<>();
        private List<String> buffer;                         // null when no transaction is open

        boolean active() { return buffer != null; }
        void begin() { buffer = new ArrayList<>(); events.add("begin"); }
        void commit() { table.addAll(buffer); buffer = null; events.add("commit"); }
        void rollback() { buffer = null; events.add("rollback"); }

        void write(String row) {
            if (active()) buffer.add(row); else table.add(row);   // no transaction: written at once
        }
    }

    /* ---------------- the proxy's handler: what @Transactional does ---------------- */
    static final class TxHandler implements InvocationHandler {
        private final Object target;
        private final TxManager tx;

        TxHandler(Object target, TxManager tx) {
            this.target = target;
            this.tx = tx;
        }

        @Override
        public Object invoke(Object proxy, Method m, Object[] args) throws Throwable {
            Method impl = target.getClass().getMethod(m.getName(), m.getParameterTypes());
            if (!impl.isAnnotationPresent(Tx.class) || tx.active()) return call(m, args);
            tx.begin();
            try {
                Object result = call(m, args);
                tx.commit();
                return result;
            } catch (Throwable t) {
                tx.rollback();
                throw t;
            }
        }

        private Object call(Method m, Object[] args) throws Throwable {
            try {
                return m.invoke(target, args);
            } catch (InvocationTargetException e) {
                throw e.getCause();
            }
        }
    }

    @SuppressWarnings("unchecked")
    static <T> T proxy(Class<T> iface, Object target, TxManager tx) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[] {iface}, new TxHandler(target, tx));
    }

    /* ---------------- the service with the pitfall ---------------- */
    interface OrderService {
        void placeOrder(String id, boolean auditFails);
        void saveOrder(String id, boolean auditFails);
    }

    static class OrderServiceImpl implements OrderService {
        final TxManager tx;
        boolean sawTransaction;

        OrderServiceImpl(TxManager tx) { this.tx = tx; }

        public void placeOrder(String id, boolean auditFails) {
            // validation, pricing ...
            saveOrder(id, auditFails);                        // means this.saveOrder(...): the proxy is not involved
        }

        @Tx
        public void saveOrder(String id, boolean auditFails) {
            sawTransaction = tx.active();
            tx.write("order " + id);
            if (auditFails) throw new IllegalStateException("audit table is full");
            tx.write("audit " + id);
        }
    }

    /* ---------------- CGLIB style: a subclass that delegates to a separate target ---------------- */
    static final class SubclassProxy extends OrderServiceImpl {
        private final OrderServiceImpl target;

        SubclassProxy(OrderServiceImpl target) {
            super(target.tx);
            this.target = target;
        }

        @Override
        public void placeOrder(String id, boolean auditFails) { target.placeOrder(id, auditFails); }

        @Override
        public void saveOrder(String id, boolean auditFails) {
            tx.begin();
            try {
                target.saveOrder(id, auditFails);
                tx.commit();
            } catch (RuntimeException e) {
                tx.rollback();
                throw e;
            }
        }
    }

    /* ---------------- fix 1: the @Tx method lives in another bean ---------------- */
    interface OrderWriter {
        void saveOrder(String id, boolean auditFails);
    }

    static final class OrderWriterImpl implements OrderWriter {
        private final TxManager tx;
        boolean sawTransaction;

        OrderWriterImpl(TxManager tx) { this.tx = tx; }

        @Tx
        public void saveOrder(String id, boolean auditFails) {
            sawTransaction = tx.active();
            tx.write("order " + id);
            if (auditFails) throw new IllegalStateException("audit table is full");
            tx.write("audit " + id);
        }
    }

    static final class CheckoutService {
        private final OrderWriter writer;                     // the container injects the PROXY of OrderWriter

        CheckoutService(OrderWriter writer) { this.writer = writer; }

        void placeOrder(String id, boolean auditFails) { writer.saveOrder(id, auditFails); }
    }

    /* ---------------- fix 2: call yourself through the proxy ---------------- */
    static final class SelfCallingService extends OrderServiceImpl {
        OrderService self;                                    // set by the container to this bean's proxy

        SelfCallingService(TxManager tx) { super(tx); }

        @Override
        public void placeOrder(String id, boolean auditFails) { self.saveOrder(id, auditFails); }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. an outside caller calls the @Tx method through the proxy: transaction
        TxManager tx = new TxManager();
        OrderServiceImpl real = new OrderServiceImpl(tx);
        OrderService bean = proxy(OrderService.class, real, tx);       // what other beans get injected
        bean.saveOrder("O-1", false);
        assert real.sawTransaction;
        assert tx.events.equals(List.of("begin", "commit"));
        assert tx.table.equals(List.of("order O-1", "audit O-1"));

        // a failure inside the transaction rolls back both rows
        assert throwsOn(() -> bean.saveOrder("O-2", true));
        assert tx.events.equals(List.of("begin", "commit", "begin", "rollback"));
        assert tx.table.size() == 2;                                    // O-2 left nothing behind

        // 2. self-invocation: placeOrder() has no @Tx and calls this.saveOrder(): no transaction
        TxManager tx2 = new TxManager();
        OrderServiceImpl real2 = new OrderServiceImpl(tx2);
        OrderService bean2 = proxy(OrderService.class, real2, tx2);
        bean2.placeOrder("O-3", false);
        assert !real2.sawTransaction;
        assert tx2.events.isEmpty();                                    // the proxy never saw saveOrder
        assert throwsOn(() -> bean2.placeOrder("O-4", true));
        assert tx2.table.equals(List.of("order O-3", "audit O-3", "order O-4"));   // half an order stays

        // 3. a subclass (CGLIB-style) proxy does not help: the target is a separate object
        TxManager tx3 = new TxManager();
        OrderServiceImpl target3 = new OrderServiceImpl(tx3);
        OrderService sub = new SubclassProxy(target3);
        sub.saveOrder("O-5", false);
        assert target3.sawTransaction;                                  // outside call: transaction
        sub.placeOrder("O-6", false);
        assert !target3.sawTransaction;                                 // inside call on `this`: none
        assert tx3.events.equals(List.of("begin", "commit"));

        // 4. fix 1: move the @Tx method to another bean and inject its proxy
        TxManager tx4 = new TxManager();
        OrderWriterImpl writer = new OrderWriterImpl(tx4);
        CheckoutService checkout = new CheckoutService(proxy(OrderWriter.class, writer, tx4));
        checkout.placeOrder("O-7", false);
        assert writer.sawTransaction;
        assert throwsOn(() -> checkout.placeOrder("O-8", true));
        assert tx4.table.equals(List.of("order O-7", "audit O-7"));     // O-8 rolled back completely

        // 5. fix 2: call through an injected reference to your own proxy
        TxManager tx5 = new TxManager();
        SelfCallingService selfCalling = new SelfCallingService(tx5);
        OrderService bean5 = proxy(OrderService.class, selfCalling, tx5);
        selfCalling.self = bean5;
        bean5.placeOrder("O-9", false);
        assert selfCalling.sawTransaction;
        assert tx5.events.equals(List.of("begin", "commit"));

        System.out.println("outside call to saveOrder: begin, commit; a failure rolls back both rows");
        System.out.println("placeOrder -> this.saveOrder: no transaction; a failure leaves 'order O-4' behind");
        System.out.println("subclass proxy: same result, the call on `this` reaches the target directly");
        System.out.println("fix: another bean, or a self reference to the proxy: transaction again");
        System.out.println("SelfInvocation: OK");
    }
}
