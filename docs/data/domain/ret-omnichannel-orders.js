IA.register({
  track: 'domain',
  slug: 'ret-omnichannel-orders',
  title: 'Omnichannel order management',
  tagline: 'Omnichannel means <b>one customer, one cart, one order history</b>, whichever door they came through. The order management system (OMS) takes an order from any channel, decides <b>where to fulfil it from</b>, and drives it through reservation, payment, picking and hand-over as a <b>long-running process</b> in which every step can fail and must be undone cleanly.',
  tldr: {
    problem: 'A customer orders a phone online for pickup. Stock was reserved, the card was authorised, the store cannot find the unit, the customer arrives anyway, and three systems each tell a different story. Nobody can say which state the order is in or what should be undone.',
    model: 'An <b>order</b> is what the customer asked for. It is split into one or more <b>fulfilment orders</b>: what a specific warehouse or store must pick and hand over. The OMS is an <b>orchestrator</b>: it validates, authorises payment, <b>reserves</b> stock, <b>sources</b> each line to a node, releases work, and reacts to events. Money follows goods: <b>authorise</b> at order, <b>capture</b> at shipment or pickup. Every forward step has a <b>compensating</b> step.',
    hook: 'For any order problem ask: what is the order’s <b>state</b>, what does each participant (inventory, payment, store, billing) <b>believe</b>, and which <b>compensation</b> brings them back in line?',
    facts: [
      { v: '30 days', l: 'US FTC mail, internet and telephone order rule: ship within the time promised, or within 30 days if none was stated; otherwise tell the customer and offer a refund' },
      { v: 'soft → hard', l: 'reservation timing: a short-lived soft hold while the customer checks out, a firm reservation once payment is authorised' },
      { v: 'auth ≠ capture', l: 'for shipped goods the card is authorised at order time and captured when the goods leave; an old authorisation must be renewed first' }
    ]
  },
  intro: {
    what: 'Order management sits between the selling channels (store, web, app, phone sales) and the places that hold stock (distribution centres and stores). It owns the life of an order after the customer says “buy”: checking it, taking payment, finding stock, telling a warehouse or a store what to do, keeping the customer informed, and handling cancellations, returns and exchanges.',
    analogy: { icon: '🍽️', title: 'A restaurant with dine-in, takeaway and delivery', text: 'One kitchen serves three kinds of customer. The pass (the OMS) takes every ticket, decides which station cooks it, and knows whether it goes to a table, a bag at the counter or a courier. If a dish runs out after the ticket is taken, somebody must tell the customer, cancel the charge and stop the courier. Orders are easy; the exceptions are the job.' },
    steps: [
      { t: 'Capture', d: 'The order is created from a cart on any channel: lines, prices, promotions, tax, delivery choice. During checkout a <b>soft reservation</b> holds the stock for a few minutes.' },
      { t: 'Validate', d: 'Address, fraud screening and, for a phone on a plan, <b>credit approval and identity verification</b>. An order can wait here for a manual review.' },
      { t: 'Authorise and reserve', d: 'The card is <b>authorised</b> (not charged) and the soft hold becomes a <b>hard reservation</b>. If either fails, the other is undone.' },
      { t: 'Source', d: 'Sourcing rules pick the node for each line: which DC or store has stock, is close, is cheap to ship from and has capacity. The result is one or more <b>fulfilment orders</b>.' },
      { t: 'Fulfil', d: 'The node picks and packs. A shipment leaves with a carrier, or the items are staged for pickup. Payment is <b>captured</b> at that moment.' },
      { t: 'Complete or reverse', d: 'Delivered or picked up, then closed. Or cancelled, returned or exchanged: each of those releases stock, refunds money and reverses side effects such as an activation or a commission.' }
    ],
    widget: 'ret-omnichannel-orders-intro',
    terms: [
      ['OMS', 'Order management system: the record of orders and the orchestrator of their fulfilment.'],
      ['fulfilment order', 'The part of an order that one node must fulfil. Also called a release or shipment.'],
      ['node', 'A place that can fulfil: a distribution centre, a store, a supplier that ships direct.'],
      ['sourcing', 'Choosing the node or nodes for each order line.'],
      ['BOPIS', 'Buy online, pick up in store. Also “click and collect”.'],
      ['ship from store', 'A store picks and packs a web order and a carrier collects it, using store stock as a small warehouse.'],
      ['endless aisle', 'A store sells an item it does not hold: the associate orders it on a tablet for home delivery.'],
      ['saga', 'A long-running process made of local steps, each with a compensating step that undoes it.']
    ]
  },
  visual: {
    title: 'An order’s state machine, with failures you can inject',
    caption: 'Choose how the order is fulfilled and step through its states. The three tiles show what inventory, payment and the customer each know at that moment. Then inject a failure: an authorisation that expired before shipment, a store that cannot find the unit, a customer who never collects. The amber steps are the <b>compensating actions</b> that put the three back in agreement.'
  },
  gotchas: [
    { trap: 'One status field for the whole order', why: 'An order with two lines can have one line delivered and one backordered. A single <code>status = SHIPPED</code> is then a lie for half of it, and customer service reads it out.', fix: 'Keep state per <b>line</b> and per <b>fulfilment order</b>. The order header shows a derived summary such as “partially shipped”.' },
    { trap: 'Capturing payment at order time for goods not yet shipped', why: 'Card network rules generally expect physical goods to be charged when they ship. Charging early creates refunds and disputes when the item turns out to be unavailable, and US consumer rules require a refund offer when a promised ship date is missed.', fix: 'Authorise at order, capture per shipment for the value of that shipment. Pre-orders and backorders are authorised again close to shipping.' },
    { trap: 'Forgetting that authorisations expire', why: 'A hold lasts a limited number of days that depends on the card network and card type. A backordered phone that ships two weeks later hits “authorisation expired” at capture, after the parcel is already packed.', fix: 'Store the authorisation time and validity. Before release to the warehouse, re-authorise if the hold is old or the amount changed, and hold the fulfilment order until that succeeds.' },
    { trap: 'Reservations that never expire', why: 'Carts are abandoned, payment pages are closed, pickup orders are never collected. Each one keeps a unit locked. On a launch day this can hide all the stock behind dead reservations.', fix: 'Every reservation has an <code>expires_at</code> and an owner. A sweeper releases expired ones. Soft holds last minutes; pickup holds last days and end with an explicit no-show cancellation.' },
    { trap: 'Assuming steps across systems are one transaction', why: 'Inventory, payment and billing are separate systems. There is no shared commit. A crash after “payment authorised” and before “stock reserved” leaves money held for an order that cannot be fulfilled.', fix: 'Model the flow as a <b>saga</b>: persist each step’s outcome, make every call idempotent, and define the compensation (void, release, cancel) for each. A recovery job resumes or compensates half-finished orders.' },
    { trap: 'Handing over a pickup order without checking who collects', why: 'Buy online with a stolen card or a taken-over account, collect in store an hour later: pickup is the fastest way to turn card fraud into a phone.', fix: 'Verify government ID against the order, or a one-time code sent to the verified contact, record who released it, and add a short fraud-review delay for risky high-value pickups.' },
    { trap: 'Activating the line when the order is placed', why: 'If a shipped phone is activated at order time, the customer pays for days of service they cannot use, and a stolen parcel is a working phone.', fix: 'Ship devices inactive. Activate on delivery confirmation or when the customer starts the device, and start billing from that moment. See <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle &amp; identifiers</a>.' }
  ],
  scenarios: [
    { title: 'Launch morning: orders accepted for stock that does not exist', symptom: 'In the first ten minutes of a phone launch the site accepts 4,000 orders for a colour with 2,500 units. Cancelling 1,500 orders makes the news.', cause: 'Availability was cached for 60 seconds and reservation happened asynchronously after order confirmation. Thousands of checkouts read the same stale “in stock”.', fix: 'Reserve synchronously and conditionally before confirming the order. Put a <b>virtual waiting room</b> in front of checkout so the arrival rate matches what the reservation path can handle. When real stock is gone, switch the button to backorder with an honest date instead of failing.', fixCode: `-- hard reservation at payment: fails instead of overselling
WITH claimed AS (
  UPDATE stock SET reserved = reserved + 1
  WHERE sku = $1 AND location_id = $2
    AND on_hand - reserved - on_hold - safety_buffer >= 1
  RETURNING sku, location_id
)
INSERT INTO reservation (order_line_id, sku, location_id, kind, expires_at)
SELECT $3, sku, location_id, 'HARD', now() + interval '14 days' FROM claimed
RETURNING reservation_id;   -- no row = sold out, offer backorder`, lang: 'sql' },
    { title: 'Pickup orders stuck in “ready” for weeks', symptom: 'Stores complain that their back room is full of bagged orders. Available stock online looks low although shelves are full.', cause: 'The pickup hold had no expiry. Customers who changed their mind never cancelled. The units stayed reserved and their authorisations had long expired.', fix: 'Define a pickup window (for example three days after “ready”), send reminders, then run the no-show flow automatically: cancel the fulfilment order, void or let lapse the authorisation, release the reservation and create a restock task for the store. Report ageing pickups per store.' },
    { title: 'Customer charged, order cancelled, money still held', symptom: 'Customers whose orders failed the credit check for device financing see a pending charge for the down payment for a week.', cause: 'The flow authorised the card first and ran the credit decision second. On decline, the order was cancelled but nobody voided the authorisation.', fix: 'Reorder the steps: decisions that often fail and cost nothing go first (credit, identity, fraud), then payment, then reservation. Register a compensation for every completed step so that cancel always voids the authorisation. Alert on authorisations older than a day that belong to cancelled orders.' },
    { title: 'Two shipments, one tracking email, wrong totals', symptom: 'An order for a phone and a case is split: phone from the DC, case from a store. The customer gets one email with one tracking number and is charged the full amount when the case ships. The phone arrives four days later.', cause: 'Notifications and capture were tied to the order, not to the fulfilment order. The first “shipped” event triggered both for everything.', fix: 'Capture and notify per fulfilment order: amount = that shipment’s lines, tax and its share of shipping. Split order-level discounts across lines once, at order time, so each shipment’s value is fixed. See the allocation method in <a href="ret-pricing-promotions.html">Pricing, promotions &amp; sales compensation</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Sourcing rule: fulfil from a single node if any node has the full quantity (cheapest such node); otherwise split, taking from the cheapest nodes first. Each node used costs its shipping cost once. The program sources an order for 3 units and one for 6. What does it print?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Node(String id, int stock, BigDecimal shipCost) {}

    static String source(List<Node> nodes, int qty) {
        List<Node> byCost = new ArrayList<>(nodes);
        byCost.sort(Comparator.comparing(Node::shipCost));
        for (Node n : byCost)
            if (n.stock() >= qty) return n.id() + "x" + qty + " " + n.shipCost();
        StringBuilder plan = new StringBuilder();
        BigDecimal cost = BigDecimal.ZERO;
        int left = qty;
        for (Node n : byCost) {
            if (left == 0) break;
            int take = Math.min(left, n.stock());
            if (take == 0) continue;
            plan.append(plan.length() > 0 ? "+" : "").append(n.id()).append("x").append(take);
            cost = cost.add(n.shipCost());
            left -= take;
        }
        return left > 0 ? "BACKORDER" : plan + " " + cost;
    }
    public static void main(String[] a) {
        List<Node> nodes = List.of(
            new Node("DC1", 2, new BigDecimal("6.00")),
            new Node("S0412", 5, new BigDecimal("9.50")),
            new Node("S0977", 1, new BigDecimal("4.00")));
        System.out.println(source(nodes, 3) + " | " + source(nodes, 6));
    }
}`, options: ['S0977x1+DC1x2 10.00 | S0977x1+DC1x2+S0412x3 19.50', 'S0412x3 9.50 | S0977x1+DC1x2+S0412x3 19.50', 'S0412x3 9.50 | BACKORDER', 'DC1x2+S0977x1 10.00 | S0412x5+S0977x1 13.50'], answer: 1, run: true, expect: 'S0412x3 9.50 | S0977x1+DC1x2+S0412x3 19.50', explain: 'For 3 units only store S0412 holds the full quantity, so it wins at 9.50 even though the two cheaper nodes together could cover it for 10.00 in two parcels. For 6 units no single node is enough, so the rule splits cheapest first: 1 + 2 + 3 across three nodes, 4.00 + 6.00 + 9.50 = <b>19.50</b>. Real engines add distance, delivery promise, store capacity and a limit on the number of splits.' },
    { kind: 'predict', q: 'A card authorisation is assumed valid for 7 days in this merchant’s configuration. An order authorised on 1 December for 849.00 ships in two parts. For each shipment the program decides whether to capture against the existing authorisation or re-authorise first. What does it print?', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Main {
    static final int VALID_DAYS = 7;
    static LocalDate authDate = LocalDate.of(2026, 12, 1);
    static BigDecimal authRemaining = new BigDecimal("849.00");

    static String onShipment(LocalDate shipDate, String amount) {
        BigDecimal amt = new BigDecimal(amount);
        long age = ChronoUnit.DAYS.between(authDate, shipDate);
        if (age > VALID_DAYS || amt.compareTo(authRemaining) > 0) {
            authDate = shipDate;              // a fresh authorisation for exactly this shipment
            authRemaining = BigDecimal.ZERO;
            return "REAUTH+CAPTURE " + amt;
        }
        authRemaining = authRemaining.subtract(amt);
        return "CAPTURE " + amt;
    }
    public static void main(String[] a) {
        String first = onShipment(LocalDate.of(2026, 12, 3), "49.00");    // case ships from a store
        String second = onShipment(LocalDate.of(2026, 12, 12), "800.00"); // backordered phone
        System.out.println(first + " | " + second + " | " + authRemaining);
    }
}`, options: ['CAPTURE 49.00 | CAPTURE 800.00 | 0.00', 'CAPTURE 849.00 | REAUTH+CAPTURE 800.00 | 0', 'CAPTURE 49.00 | REAUTH+CAPTURE 800.00 | 0', 'REAUTH+CAPTURE 49.00 | REAUTH+CAPTURE 800.00 | 0'], answer: 2, run: true, expect: 'CAPTURE 49.00 | REAUTH+CAPTURE 800.00 | 0', explain: 'The case ships after 2 days: the hold is fresh, so <b>capture 49.00</b> and 800.00 of the authorisation remains. The phone ships on day 11, past the 7 days, so the old hold cannot be relied on: <b>re-authorise 800.00</b>, then capture. The rest of the old hold should also be reversed so the customer does not see both. The 7 days is an example; the real validity depends on the network and card type and belongs in configuration.' },
    { kind: 'predict', q: 'An order for store pickup receives a stream of events, some of them invalid for its current state. Invalid transitions are rejected and counted. What are the final state and the number of rejections?', code: `import java.util.*;

public class Main {
    enum State { CREATED, VALIDATED, AUTHORISED, RESERVED, RELEASED, PICKED, READY_FOR_PICKUP, SHIPPED, PICKED_UP, CANCELLED, CLOSED }

    static final Map<State, Set<State>> ALLOWED = new EnumMap<>(State.class);
    static {
        ALLOWED.put(State.CREATED, EnumSet.of(State.VALIDATED, State.CANCELLED));
        ALLOWED.put(State.VALIDATED, EnumSet.of(State.AUTHORISED, State.CANCELLED));
        ALLOWED.put(State.AUTHORISED, EnumSet.of(State.RESERVED, State.CANCELLED));
        ALLOWED.put(State.RESERVED, EnumSet.of(State.RELEASED, State.CANCELLED));
        ALLOWED.put(State.RELEASED, EnumSet.of(State.PICKED, State.CANCELLED));
        ALLOWED.put(State.PICKED, EnumSet.of(State.READY_FOR_PICKUP, State.SHIPPED, State.CANCELLED));
        ALLOWED.put(State.READY_FOR_PICKUP, EnumSet.of(State.PICKED_UP, State.CANCELLED));
        ALLOWED.put(State.SHIPPED, EnumSet.of(State.CLOSED));
        ALLOWED.put(State.PICKED_UP, EnumSet.of(State.CLOSED));
    }
    public static void main(String[] a) {
        State s = State.CREATED;
        int rejected = 0;
        List<State> events = List.of(State.VALIDATED, State.AUTHORISED, State.RESERVED, State.RELEASED,
            State.PICKED, State.READY_FOR_PICKUP, State.SHIPPED, State.PICKED_UP, State.CANCELLED,
            State.PICKED_UP, State.CLOSED);
        for (State next : events) {
            if (ALLOWED.getOrDefault(s, Set.of()).contains(next)) s = next; else rejected++;
        }
        System.out.println(s + " " + rejected);
    }
}`, options: ['CLOSED 3', 'CANCELLED 2', 'CLOSED 2', 'SHIPPED 4'], answer: 0, run: true, expect: 'CLOSED 3', explain: 'From READY_FOR_PICKUP, SHIPPED is not allowed: rejected (1). PICKED_UP is accepted. CANCELLED after pickup is not allowed: it would have to be a return (2). The duplicate PICKED_UP event is rejected too (3). CLOSED is then accepted. A table of allowed transitions turns late, duplicated and out-of-order events into counted rejections instead of corrupt state.' },
    { kind: 'concept', q: 'A customer adds the last unit to the cart and starts checkout. When should the stock be reserved?', options: ['Only when the parcel is packed', 'A short soft hold during checkout, converted to a hard reservation when payment is authorised', 'A permanent reservation as soon as the item is in any cart', 'Never; rely on the stock count being fresh'], answer: 1, explain: 'Reserving at add-to-cart for a long time lets abandoned carts lock stock. Reserving only at packing oversells. The usual compromise is a soft hold of a few minutes at checkout, then a hard reservation tied to the paid order, each with an expiry.' },
    { kind: 'concept', q: 'An online order includes a financed phone, a new line and a number port-in. Which checks must pass before the OMS releases it for fulfilment?', options: ['None; ship first and check later', 'Credit approval for the financing and identity verification; the port request is validated but completes at activation', 'Only the card authorisation', 'Only the stock reservation'], answer: 1, explain: 'Financing is credit, so it needs a credit decision, and opening an account needs identity verification to stop subscription fraud. The device is then shipped inactive, and the number port completes when the line is activated on receipt. See <a href="tel-devices-credit-fraud.html">Devices, credit &amp; fraud</a>.' },
    { kind: 'concept', q: 'A store is asked to pick a web order and cannot find the unit the system says it has. What should the OMS do?', options: ['Cancel the whole order and refund', 'Leave the order with the store until stock arrives', 'Record a short pick, release that store’s reservation, trigger a stock adjustment or count, and re-source the line to another node', 'Mark it shipped so the metrics stay green'], answer: 2, explain: 'A short pick is information: the store’s book stock is wrong. Correct the book (so the same unit is not promised again), free the reservation and try another node. Only if no node can fulfil does the line become a backorder or a cancellation with a void.' },
    { kind: 'concept', q: 'Why does an OMS use a saga rather than a distributed transaction across inventory, payment and billing?', options: ['Sagas are faster to type', 'Those systems are separate, some are external, and steps take minutes to days; each step commits locally and a failure later is undone by compensating steps', 'Because Postgres has no transactions', 'Because payments cannot be reversed'], answer: 1, explain: 'A card processor will not join your database transaction, and an order lives for days. So each participant commits its own step and the orchestrator records progress. If a later step fails, it runs compensations: void the authorisation, release the reservation, cancel the activation.' },
    { kind: 'concept', q: 'A customer bought online and returns the phone in a store. Which statement is right?', options: ['The store cannot accept it; web orders go back by post only', 'The store looks up the online order, matches the serial, creates a return against the original order lines, and the refund goes to the original tender', 'The store sells the customer a new phone and keeps the old one', 'The store refunds in cash'], answer: 1, explain: 'Cross-channel returns are a core omnichannel promise. They need a shared order history, serial matching, a refund to the original payment and stock landing in the store’s hold status, where it may later be transferred back to the DC.' }
  ],
  interview: [
    { q: 'What does “omnichannel” mean and how is it different from multichannel?', a: '<p><b>Multichannel</b>: the retailer sells in stores, on the web and by phone, each with its own stock, prices and order history. <b>Omnichannel</b>: the channels share <a href="ret-customer-loyalty.html">one customer profile</a>, <a href="ret-ecommerce-search.html">one catalogue</a> and price logic, one view of inventory and one order history, so a journey can cross them: start a cart in the app and finish in store, buy online and collect or return in store, order from a store tablet for home delivery.</p><p>Technically that needs shared services (cart, pricing, inventory availability, OMS, customer) used by every channel instead of copies per channel.</p>', lvl: 'core' },
    { q: 'Walk me through an online order for a phone from click to delivery.', a: '<ol><li><b>Created</b> from the cart with prices, promotions, tax; soft hold on stock.</li><li><b>Validated</b>: address, fraud score; for a financed phone or new line, credit decision and identity check.</li><li><b>Payment authorised</b> for the amount due today (tax, down payment, accessories).</li><li><b>Reserved</b>: hard reservation; <b>sourced</b> to a DC or store; <b>released</b> as a fulfilment order.</li><li><b>Picked</b> (the IMEI is scanned and bound to the order line), <b>packed</b>, <b>shipped</b>: payment captured, tracking sent.</li><li><b>Delivered</b>; the device is activated on receipt and billing starts.</li><li><b>Closed</b> after the return window; trade-in kit tracked separately if there is one.</li></ol>', fu: 'At which step is the IMEI known? At pick. Until then the order line holds a SKU; the serial is bound when a specific unit is scanned.', lvl: 'core' },
    { q: 'Why separate the order from fulfilment orders?', a: 'The order is the contract with the customer: what, how much, where to. A fulfilment order is an instruction to one node: these lines, this quantity, this method. One order can produce several (split shipment, mixed pickup and delivery, backorder) and they progress independently. Capture, tracking, notifications and returns attach to the fulfilment order. Re-sourcing replaces a fulfilment order without touching the customer’s order.', lvl: 'core' },
    { q: 'How do sourcing rules decide which node fulfils?', a: '<p>Filters first: nodes that hold available stock, are enabled for the fulfilment method, can ship to the address and have capacity today. Then ranking: fewest shipments, shortest delivery time against the promise, lowest shipping and handling cost, with business weights such as “prefer stores with excess stock” or “protect store stock in launch week”.</p><p>The output is an assignment of quantities to nodes, possibly split. It should be recomputed when a node rejects (short pick) and it should be explainable: store why each node was chosen.</p>', lvl: 'core' },
    { q: 'Compare the fulfilment modes and what each demands from systems.', a: '<ul><li><b>Ship to home from a DC</b>: the baseline. Warehouse management, carrier integration.</li><li><b>BOPIS</b>: accurate store stock, a store picking app, staging locations, pickup verification, no-show handling.</li><li><b>Reserve online</b>: a hold without payment; pay in store through the POS.</li><li><b>Ship from store</b>: stores act as small warehouses: packing materials, carrier pickups, capacity limits so staff still serve customers.</li><li><b>Same-day courier</b>: tight cut-offs and live courier status.</li><li><b>Endless aisle</b>: a store order for home delivery, paid at the counter, credited to the selling associate.</li></ul>', lvl: 'core' },
    { q: 'How do you handle payment timing for orders that ship later or in parts?', a: '<p>Authorise at order time for the amount due. Capture per shipment, for that shipment’s value. Track the remaining authorised amount. Before releasing a fulfilment order, check the authorisation’s age against its validity and the amount against what remains; if either fails, re-authorise and hold the release until it succeeds. On cancel, void what is left.</p><p>All payment calls carry idempotency keys derived from the order and shipment, because the release and ship events can be delivered more than once. See <a href="ret-pos-payments.html">Point of sale &amp; payments</a>.</p>', fu: 'What if the re-authorisation is declined? Hold the shipment, notify the customer with a deadline to update payment, then cancel and release stock.', lvl: 'deep' },
    { q: 'Design the saga for a pickup order. What are the steps and compensations?', a: '<p>Each forward step is paired with the action that undoes it:</p><ul><li>Credit and identity approved → <i>cancel the application</i></li><li>Payment authorised → <i>void the authorisation</i></li><li>Stock hard-reserved at the store → <i>release the reservation</i></li><li>Store picked and staged → <i>restock task</i></li><li>Customer notified “ready” → <i>notify the cancellation</i></li><li>Picked up: capture, activate, commission → from here on it is a <i>return</i>, not a cancel</li></ul><p>The orchestrator persists the saga state after each step, calls participants with idempotency keys, and on failure runs compensations in reverse order. Timers drive expiry (no-show). A recovery job picks up sagas stuck in a step.</p>', lvl: 'deep' },
    { q: 'What is specific to telecom orders?', a: '<p>The order is partly a contract. It may contain a <b>service plan</b>, a <b>new line or upgrade</b>, a <b>number port-in</b>, <b>device financing</b> and a <b>trade-in</b>. So before fulfilment it needs a credit decision and identity verification. The device ships <b>inactive</b> and is activated on receipt; with eSIM the profile is downloaded at activation. A port-in completes at activation, not at order. An upgrade with trade-in sends a return kit and tracks the old device back, with the credit provisional until it is graded.</p><p>The OMS therefore talks to the operator’s BSS for product order and provisioning as well as to the warehouse: see <a href="tel-bss-oss.html">BSS &amp; OSS</a>.</p>', lvl: 'core' },
    { q: 'How do you keep OMS, inventory, payment and billing consistent?', a: '<p>Accept that they are <b>eventually consistent</b> and make convergence certain. Each service owns its data and publishes events through a transactional <b>outbox</b>. Consumers are <b>idempotent</b> (dedupe on event id). Commands carry idempotency keys. The OMS keeps the authoritative order state and a record of what it asked each participant to do and what they answered.</p><p>Then prove it with reconciliations: reserved quantity in inventory = open reservations in the OMS; captured amounts = shipped value; activated lines = delivered or picked-up device orders. Breaks become cases with an age.</p>', lvl: 'deep' },
    { q: 'How would you prepare the order path for a launch day?', a: 'Control the arrival rate with a <b>virtual waiting room</b> and per-user limits. Keep the critical path short: availability from a fast store that is decremented by reservation, synchronous conditional reservation, asynchronous everything else (emails, analytics). Pre-compute tax and promotions where possible. Degrade gracefully: switch to backorder with dates instead of errors. Load test with realistic checkouts, protect downstream systems (payment, credit bureau, BSS) with queues, bulkheads and timeouts, and have a tested plan for overselling: who is told what and when.', lvl: 'deep' },
    { q: 'What happens in the store for a pickup order?', a: 'The store device receives a <b>pick task</b> with a deadline. An associate picks the item, scans it (the serial for a phone), puts it in a <b>staging</b> location and confirms; the customer gets “ready for pickup”. On arrival the associate finds the order, verifies ID or a code, has the customer sign, and completes the hand-over on the POS, which captures payment and triggers activation. If the unit cannot be found the associate records a short pick. If nobody comes within the window, the order is cancelled and a <b>restock</b> task returns the unit to the shelf.', lvl: 'core' },
    { q: 'How do appointments and queues connect to orders?', a: 'A phone sale takes long, so stores manage demand with check-in queues and bookable appointments. An appointment is a reservation of <b>staff time</b>, just as a stock reservation is of a unit: it has a slot, a reason, an expiry (late arrival) and no-show handling. Linking it to a cart or a pickup order lets the store prepare the device in advance and lets the system measure conversion from appointment to sale. Capacity for slots comes from the workforce schedule.', lvl: 'core' }
  ],
  code: [
    { title: 'Order saga with compensations (Java)', lang: 'java', code: `import java.util.ArrayDeque;
import java.util.Deque;

enum OrderState { CREATED, VALIDATED, AUTHORISED, RESERVED, RELEASED, READY_FOR_PICKUP, PICKED_UP, CANCELLED, CLOSED }

sealed interface StepResult permits StepResult.Ok, StepResult.Failed {
    record Ok(String reference) implements StepResult {}
    record Failed(String reason) implements StepResult {}
}

interface Step {
    OrderState resultsIn();
    StepResult run(String orderId, String idempotencyKey);      // safe to call twice
    void compensate(String orderId, String reference);          // void, release, cancel ...
}

final class OrderSaga {
    private record Done(Step step, String reference) {}
    private final Deque<Done> completed = new ArrayDeque<>();
    private OrderState state = OrderState.CREATED;

    /** Runs the steps in order. On the first failure, undoes the completed ones in reverse. */
    OrderState execute(String orderId, java.util.List<Step> steps) {
        for (Step step : steps) {
            String key = orderId + ":" + step.resultsIn();       // stable across retries and restarts
            switch (step.run(orderId, key)) {
                case StepResult.Ok ok -> {
                    completed.push(new Done(step, ok.reference()));
                    state = step.resultsIn();
                    persist(orderId, state, ok.reference());     // same transaction as the outbox event
                }
                case StepResult.Failed failed -> {
                    while (!completed.isEmpty()) {
                        Done d = completed.pop();
                        d.step().compensate(orderId, d.reference());
                    }
                    state = OrderState.CANCELLED;
                    persist(orderId, state, failed.reason());
                    return state;
                }
            }
        }
        return state;
    }
    private void persist(String orderId, OrderState s, String detail) { /* UPDATE order + INSERT outbox */ }
}`, note: 'Cheap checks that often fail (credit, identity, fraud) go first, so there is less to compensate. The idempotency key is built from the order and the step, never generated inside a retry.' },
    { title: 'Orders, fulfilment orders, reservations (Postgres)', lang: 'sql', code: `CREATE TABLE sales_order (
  order_id     text PRIMARY KEY,
  customer_id  text NOT NULL,
  channel      text NOT NULL CHECK (channel IN ('WEB','APP','STORE','TELESALES')),
  placed_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_line (
  order_line_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id      text NOT NULL REFERENCES sales_order,
  sku           text NOT NULL,
  qty           int  NOT NULL CHECK (qty > 0),
  net_amount    numeric(12,2) NOT NULL,     -- after the line's share of order discounts
  tax_amount    numeric(12,2) NOT NULL,
  state         text NOT NULL DEFAULT 'CREATED'
);

CREATE TABLE fulfilment_order (
  fo_id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id     text NOT NULL REFERENCES sales_order,
  node_id      text NOT NULL,               -- DC or store chosen by sourcing
  method       text NOT NULL CHECK (method IN ('SHIP','PICKUP','SHIP_FROM_STORE','COURIER')),
  state        text NOT NULL DEFAULT 'RELEASED',
  ready_at     timestamptz,
  pickup_by    timestamptz,                 -- end of the pickup window
  captured     numeric(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE reservation (
  reservation_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_line_id  bigint REFERENCES order_line,
  cart_id        text,
  sku            text NOT NULL,
  location_id    text NOT NULL,
  kind           text NOT NULL CHECK (kind IN ('SOFT','HARD')),
  expires_at     timestamptz NOT NULL,
  released_at    timestamptz
);

-- Sweeper: release expired holds and give the stock back, in one statement.
WITH expired AS (
  UPDATE reservation SET released_at = now()
  WHERE released_at IS NULL AND expires_at < now()
  RETURNING sku, location_id
), per_stock AS (
  SELECT sku, location_id, count(*) AS n FROM expired GROUP BY sku, location_id
)
UPDATE stock s SET reserved = s.reserved - p.n
FROM per_stock p WHERE s.sku = p.sku AND s.location_id = p.location_id;

-- No-shows: pickup orders past their window that nobody collected.
SELECT fo_id, order_id, node_id, pickup_by
FROM fulfilment_order
WHERE method = 'PICKUP' AND state = 'READY_FOR_PICKUP' AND pickup_by < now();`, note: 'Every reservation has an expiry. The sweeper is the safety net; the normal path releases reservations explicitly on cancel and consumes them on pick.' }
  ]
});
