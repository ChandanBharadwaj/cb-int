IA.register({
  track: 'domain',
  slug: 'tel-bss-oss',
  title: 'BSS & OSS: the systems map',
  tagline: '<b>BSS</b> (business support systems) face the customer: catalog, orders, charging, bills, payments. <b>OSS</b> (operations support systems) face the network: inventory, provisioning, faults, performance. An order is the thing that crosses the line: it starts as a <b>product</b> the customer bought and ends as <b>resources</b> configured on network elements.',
  tldr: {
    problem: 'An operator runs hundreds of applications, many inherited through mergers, with names that mean nothing outside the company. Without a map, an engineer cannot say where their service sits, why an order can be “complete” in one system and “stuck” in another, or why a simple plan change touches nine systems.',
    model: 'Three layers, from the TM Forum information model: a <b>product</b> is what is sold and billed (a plan, an add-on, a device). A <b>service</b> is what the product delivers technically (mobile data, voice, voicemail). A <b>resource</b> is what the service consumes (a phone number, a SIM profile, a subscriber record in the core, a port). Order management <b>decomposes</b> a product order into service orders and then resource orders, runs them in dependency order across many systems, and tracks each step.',
    hook: 'For any customer action ask: which system owns the <b>customer and order</b> (BSS), which systems must <b>change the network</b> (OSS), and which system will <b>charge</b> for it. Then ask what happens when step 6 of 9 fails. That last question is most of the engineering.',
    facts: [
      { v: '3 layers', l: 'product (commercial, sold and billed) → service (customer-facing and resource-facing) → resource (numbers, SIMs, network configuration)' },
      { v: 'TMF622 → 641 → 652', l: 'TM Forum Open APIs for product ordering, service ordering and resource ordering: one per layer of decomposition' },
      { v: 'PONR', l: 'point of no return: the step after which an in-flight order can no longer be cancelled or amended, only completed and then changed by a new order' }
    ]
  },
  intro: {
    what: 'BSS and OSS are the two halves of an operator’s IT. BSS covers everything about the customer and the money. OSS covers everything about making the network deliver what was sold and keeping it healthy. The industry body <b>TM Forum</b> publishes shared vocabulary for both: a process map (eTOM), an information model (SID) and a set of REST API specifications (Open APIs). Real estates never match the standard exactly, but the vocabulary is what people use in interviews and vendor documents.',
    analogy: { icon: '🍽️', title: 'A restaurant: front of house and kitchen', text: 'Front of house has the menu, takes the order, brings the bill and takes payment: that is BSS. The kitchen has the pantry stock list, the stations that cook, and someone watching for burnt pans: that is OSS. The menu says “burger”. The kitchen ticket says “grill a patty, toast a bun, fry potatoes”. Splitting one menu item into kitchen tasks is order decomposition, and a missing ingredient halfway through is order fallout.' },
    steps: [
      { t: 'Catalog', d: 'Product managers define offers in the <b>product catalog</b>: plans, add-ons, devices, prices, eligibility and compatibility rules. Each product specification maps to service specifications. A catalog-driven stack lets a new plan launch by configuration instead of code.' },
      { t: 'Capture', d: 'A channel (store app, web, care desktop, dealer portal) builds a cart, checks eligibility and credit, and prices it: configure, price, quote (<b>CPQ</b>). The result is a <b>product order</b> with one item per line and action: add, modify, delete. See <a href="ret-omnichannel-orders.html">Omnichannel order management</a>.' },
      { t: 'Decompose and orchestrate', d: '<b>Order management</b> splits the product order into service orders and resource orders, works out dependencies (a number must be assigned before the subscriber profile is created), and runs the plan. This is a long-running workflow, seconds to days.' },
      { t: 'Provision', d: 'The <b>provisioning</b> or activation system translates service orders into commands for network elements: create the subscriber in the subscriber database, attach the policy profile, download the eSIM profile. <b>Inventory</b> records which resource is used by which service.' },
      { t: 'Charge and bill', d: 'On completion, order management tells <b>charging and billing</b> what the customer now has and from when. Usage is rated, recurring charges are billed, payments are collected. See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.' },
      { t: 'Assure', d: 'Fault and performance systems watch the network. An outage becomes alarms, then a network trouble ticket, then (through service inventory) a list of affected customers that care can see: <a href="tel-care-assurance.html">Customer care &amp; service assurance</a> follows that path. See <a href="tel-network-for-engineers.html">The network for app engineers</a>.' }
    ],
    widget: 'tel-bss-oss-intro',
    terms: [
      ['CRM', 'Customer relationship management: accounts, contacts, interactions, cases. The care agent’s main screen.'],
      ['product catalog', 'The master list of what can be sold, with prices, rules and the mapping to technical services.'],
      ['CFS / RFS', 'Customer-facing service (what the customer experiences, such as “mobile data”) and resource-facing service (how it is realised, such as a subscription profile in the core).'],
      ['order fallout', 'An order that stopped because a step failed or timed out and needs automatic recovery or manual work.'],
      ['service inventory', 'The record of every active service instance and the resources it uses. The OSS counterpart of the customer’s product list.'],
      ['mediation', 'Collects usage records from the network and normalises them for charging and billing.'],
      ['eTOM / SID', 'TM Forum’s Business Process Framework (process map) and Information Framework (data model): party, customer, product, service, resource.'],
      ['ODA', 'Open Digital Architecture: TM Forum’s component model for a modular, API-based BSS/OSS stack.']
    ]
  },
  visual: {
    title: 'Which systems does a customer action touch?',
    caption: 'Pick a customer action. The systems involved light up and are numbered in the order they act; grey systems are not involved. Step through to read what each system does and what it hands to the next. Notice that even “pay my bill” crosses several systems, and that a new line touches both halves.'
  },
  gotchas: [
    { trap: 'Treating order completion as one event', why: 'An order completes in stages: captured, validated, provisioned on the network, billing updated, commissions notified. Each system has its own idea of “done”. A line can be working on the network while billing has not started (revenue leakage) or billed while not working (a very angry customer).', fix: 'Model the order as a state machine with one status per order item and per milestone. Define completion as “network and billing both confirmed”, and reconcile active services in inventory against billed products daily.' },
    { trap: 'Retrying a provisioning step without idempotency', why: 'A timeout from a network element does not mean the command failed. Sending “create subscriber” again may return an “already exists” error that the workflow treats as failure, or may double-assign a resource.', fix: 'Give every downstream request an idempotency key derived from order item and step. Make the adapter treat “already in the requested state” as success. Query the element’s state before compensating.' },
    { trap: 'Rolling back after the point of no return', why: 'Some steps cannot be undone: a number has been ported in from another operator, a device has shipped, an eSIM profile has been downloaded. Trying to compensate leaves the customer with no service at all.', fix: 'Mark the point of no return in each order plan. Before it, cancel by running compensations in reverse order. After it, roll <b>forward</b>: fix and complete, then issue a follow-up order if the customer changed their mind.' },
    { trap: 'Hard-coding product logic in every system', why: 'If the plan name appears in <code>if</code> statements in the order manager, the provisioning adapter, the bill formatter and the care desktop, a new plan needs releases everywhere and the systems drift apart.', fix: 'Keep rules in the catalog: product specification → service specifications → characteristics. Downstream systems read characteristics (for example a throttle threshold) rather than product names.' },
    { trap: 'Assuming one customer has one record', why: 'After mergers an operator often runs two or more billing systems and CRMs side by side for years. The same person can exist in both. A migration moves accounts in waves, so for a long time every channel must work with either stack (see <a href="tel-data-migration-ai.html">Customer data, churn models &amp; migrations</a>).', fix: 'Introduce a stable enterprise customer and account identifier with cross-references to each legacy key. Route by a lookup, not by guessing from identifier format. Treat migration status as data on the account.' },
    { trap: 'Ignoring batch because the architecture diagram shows APIs', why: 'Bill runs, usage files, number-portability files, roaming settlement files, commission feeds and general-ledger postings are still batch. A design that only considers the online path misses where most money-affecting defects appear.', fix: 'Give files the same care as APIs: unique file identifiers, record counts and control totals in trailers, duplicate-file detection, restartable loads and reconciliation reports.' }
  ],
  scenarios: [
    { title: 'Line works, but is never billed', symptom: 'Revenue assurance finds several thousand lines active in the core subscriber database with no matching billed product. They were activated over three weeks.', diagnose: 'Compare service inventory (active mobile service instances with activation date) with billing (active recurring charges by line). Group the differences by order type and channel.', cause: 'A new order type skipped the “notify billing” step when the provisioning callback arrived after a workflow timeout. The order was marked complete by a manual fallout action that only checked the network.', fix: 'Make billing activation a mandatory milestone before an order can close. Add a daily reconciliation: every active service must map to an active billed product and the reverse. Back-bill according to policy and regulation, which may limit how far back a customer can be charged.' },
    { title: 'Fallout queue grows after a catalog change', symptom: 'After a new plan launches, 8% of plan-change orders stop at provisioning with “unknown service profile”.', cause: 'The product catalog was updated with the new plan and its service mapping. The provisioning system’s own table of policy profiles was updated in a separate release that slipped. The two catalogs disagreed for two days.', fix: 'Publish catalog changes as one versioned package consumed by all systems, with an effective date. Add a pre-launch test order per new offer in production-like environments. Let stuck orders be resubmitted in bulk once the mapping exists, using the original idempotency keys.' },
    { title: 'Duplicate activation after a channel timeout', symptom: 'A store app shows an error after 30 seconds. The rep submits again. The customer ends up with two lines and two SIMs on one device order.', cause: 'The channel timed out while order capture was still processing. The second submission had a new cart identifier, so nothing recognised it as the same intent.', fix: 'The client generates an idempotency key when the cart is created and sends it on every submit. Order capture stores it with a unique constraint and returns the existing order. The app polls order status instead of resubmitting.' },
    { title: 'Outage, but care cannot see who is affected', symptom: 'A regional outage floods call centres. Agents have no banner and open thousands of individual tickets.', cause: 'Network fault management knew within minutes which sites were down. There was no link from site to served area to customers, so the information stayed inside the network operations centre.', fix: 'Correlate alarms to a network trouble ticket with an affected geography, publish it as an event, and let CRM match it to customers by address and recent serving cell. Show a known-issue banner and suppress individual tickets.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A product order adds two lines, each on a plan that needs voice, data and messaging services, and one line also has a hotspot add-on. Each service needs one core profile change; each new line also needs a number and a SIM. How many product order items, service order items and resource order items result?', code: `import java.util.*;

public class Main {
    record ProductItem(String line, String product) {}
    static final Map<String, List<String>> SERVICES = Map.of(
        "PLAN_UNL", List.of("VOICE", "DATA", "SMS"),
        "ADDON_HOTSPOT", List.of("TETHERING"));

    public static void main(String[] a) {
        List<ProductItem> order = List.of(
            new ProductItem("L1", "PLAN_UNL"), new ProductItem("L2", "PLAN_UNL"),
            new ProductItem("L2", "ADDON_HOTSPOT"));
        int services = 0, resources = 0;
        Set<String> newLines = new TreeSet<>();
        for (ProductItem p : order) {
            services += SERVICES.get(p.product()).size();
            resources += SERVICES.get(p.product()).size();      // one profile change per service
            newLines.add(p.line());
        }
        resources += newLines.size() * 2;                        // MSISDN + SIM per new line
        System.out.println(order.size() + " " + services + " " + resources);
    }
}`, options: ['3 3 3', '3 7 11', '2 6 10', '3 7 7'], answer: 1, run: true, expect: '3 7 11', explain: 'Three product items become 3 + 3 + 1 = 7 service items. Each needs a profile change (7) and the two new lines need a number and a SIM each (4): 11 resource items. One click in a store fans out to many technical steps, each of which can fail.' },
    { kind: 'predict', q: 'An activation saga runs five steps. Step 4 (create the subscriber in the core) fails. Which compensations run, in which order?', code: `import java.util.*;

public class Main {
    record Step(String name, String undo) {}
    public static void main(String[] a) {
        List<Step> plan = List.of(
            new Step("reserveNumber", "releaseNumber"),
            new Step("reserveSim", "releaseSim"),
            new Step("authorisePayment", "voidPayment"),
            new Step("createSubscriber", "deleteSubscriber"),
            new Step("startBilling", "stopBilling"));
        Deque<Step> done = new ArrayDeque<>();
        List<String> log = new ArrayList<>();
        for (Step s : plan) {
            if (s.name().equals("createSubscriber")) { log.add("FAIL " + s.name()); break; }
            done.push(s);
        }
        while (!done.isEmpty()) log.add(done.pop().undo());
        System.out.println(String.join(" > ", log));
    }
}`, options: ['FAIL createSubscriber > releaseNumber > releaseSim > voidPayment', 'FAIL createSubscriber > voidPayment > releaseSim > releaseNumber', 'FAIL createSubscriber > deleteSubscriber > voidPayment > releaseSim > releaseNumber', 'FAIL createSubscriber'], answer: 1, run: true, expect: 'FAIL createSubscriber > voidPayment > releaseSim > releaseNumber', explain: 'Completed steps are compensated in reverse order. The failed step itself is not compensated by default, but a careful adapter first checks whether the subscriber was in fact created (a timeout is not a failure). Billing never started, so there is nothing to stop.' },
    { kind: 'predict', q: 'A provisioning adapter is called four times because of retries. It keys requests by order item and step. How many commands reach the network element, and what does the last call return?', code: `import java.util.*;

public class Main {
    static final Map<String, String> results = new HashMap<>();
    static int sent = 0;

    static String provision(String orderItem, String step) {
        return results.computeIfAbsent(orderItem + "/" + step, k -> { sent++; return "OK#" + sent; });
    }
    public static void main(String[] a) {
        provision("ORD-7:1", "createSubscriber");
        provision("ORD-7:1", "attachPolicy");
        provision("ORD-7:1", "createSubscriber");            // retry after timeout
        String last = provision("ORD-7:1", "attachPolicy");  // retry after restart
        System.out.println(sent + " " + last);
    }
}`, options: ['4 OK#4', '2 OK#2', '2 OK#4', '3 OK#2'], answer: 1, run: true, expect: '2 OK#2', explain: 'Only the first call per key reaches the element; retries return the stored result. In production the map is a table with a unique key written in the same transaction as the step’s status, so it survives restarts.' },
    { kind: 'concept', q: 'Which system is the source of truth for “which phone number is assigned to which SIM right now”?', options: ['The product catalog', 'Resource/service inventory (with the core subscriber database as the network’s copy)', 'The bill formatter', 'The data warehouse'], answer: 1, explain: 'Inventory in OSS owns resource assignments. The core subscriber database holds the operational copy the network uses. CRM and billing hold references. When they disagree, inventory and the network are reconciled first.' },
    { kind: 'concept', q: 'Which TM Forum artefact is an information model rather than a process map or an API?', options: ['eTOM', 'SID', 'TMF622', 'ODA'], answer: 1, explain: 'SID (the Information Framework) defines entities such as party, customer, product, service and resource. eTOM is the Business Process Framework. TMF622 is the Product Ordering API. ODA is the component architecture.' },
    { kind: 'concept', q: 'A customer wants to cancel an in-flight order to bring their number from another operator. The port has already completed. What should order management do?', options: ['Run all compensations and release the number', 'Reject the cancel: the order is past the point of no return; complete it, then handle the change as a new order', 'Delete the order row', 'Retry the port'], answer: 1, explain: 'After the port, releasing the number would leave it working nowhere. Past the point of no return the only safe direction is forward. Leaving again is a new port-out initiated by the next operator.' },
    { kind: 'concept', q: 'Why do operators with two billing systems after a merger not simply switch everyone over one weekend?', options: ['Licences forbid it', 'Every account has in-flight bills, balances, device loans, promotions and history that must be converted and reconciled; risk is managed by migrating in waves', 'Billing systems cannot import data', 'Regulators require two systems'], answer: 1, explain: 'A migration converts open receivables, instalment plans, promotion schedules, tax settings and cycle dates. Waves by bill cycle limit the blast radius and allow reconciliation of each wave: counts, balances and the first bill compared with the last one from the old system.' }
  ],
  interview: [
    { q: 'What is the difference between BSS and OSS?', a: '<b>BSS</b> supports the business: customer management, catalog, order capture, charging, billing, payments, collections, partner and commission management. <b>OSS</b> supports operations of the network: inventory, provisioning and activation, fault and performance management, workforce management. Order management straddles both: commercial order management on the BSS side, service order management on the OSS side.', lvl: 'core' },
    { q: 'Walk me through what happens when a customer adds a line in a store.', a: '<ol><li>The store app identifies the account in CRM and checks credit and eligibility.</li><li>CPQ prices the plan and device from the catalog; payment for tax or down payment is taken at the point of sale (see <a href="ret-pos-payments.html">Point of sale &amp; payments</a>).</li><li>A product order is submitted. Order management decomposes it.</li><li>Number management assigns a phone number; SIM or eSIM inventory assigns a profile; device inventory records the IMEI.</li><li>Provisioning creates the subscriber in the core and attaches the plan’s policy profile.</li><li>Billing adds recurring charges and the instalment plan, prorated from today.</li><li>Events go to commissions, analytics and the customer notification service.</li></ol>', fu: 'Where can it stop? Credit decision, number or SIM reservation, the core rejecting the profile, billing rejecting the account state. Each needs a defined recovery.', lvl: 'core' },
    { q: 'Explain product, service and resource with an example.', a: 'Product: “Unlimited Plus plan, 55 a month” and “hotspot add-on”. Customer-facing services: mobile voice, mobile data with a premium data threshold, tethering. Resource-facing services and resources: a subscriber record with a policy profile in the core, an MSISDN, an IMSI on a SIM profile. Billing cares about products; the network cares about resources; services are the translation layer that lets either side change without breaking the other.', lvl: 'core' },
    { q: 'Why is order orchestration modelled as a saga?', a: 'An order spans many systems that do not share a transaction and may take minutes or days (shipping, porting). A saga runs local steps, records each outcome durably, and on failure either retries, runs <b>compensations</b> for completed steps in reverse order, or parks the order for manual handling. Steps must be idempotent, the workflow state must survive restarts, and the plan must mark the point of no return.', fu: 'Orchestration or choreography? Orders are usually orchestrated by a central workflow because the business needs one place to see status, handle fallout and amend in flight.', lvl: 'deep' },
    { q: 'What is order fallout and how do you reduce it?', a: 'Orders that leave the automatic path. Causes: data that fails validation downstream, catalog mismatches, resource conflicts, timeouts, element errors. Reduce it by validating at capture with the same rules provisioning will apply, by idempotent retries with backoff for transient errors, by classifying errors (retryable, fixable by rule, needs a human), by auto-remediation for the top few causes, and by measuring fallout rate and age per cause.', lvl: 'deep' },
    { q: 'What does catalog-driven mean, and what are its limits?', a: 'Offers, prices, eligibility rules and the mapping from product to services are data in a central catalog. Order capture, decomposition, charging and bill presentation read it. New offers launch without code. The limits: genuinely new behaviour still needs code; the catalog becomes a critical system needing versioning, effective dates, testing and controlled promotion between environments; and every consuming system must take the same version at the same time.', lvl: 'deep' },
    { q: 'Which TM Forum standards do you know?', a: '<ul><li><b>eTOM</b> (Business Process Framework): process areas such as fulfilment, assurance and billing.</li><li><b>SID</b> (Information Framework): shared entities.</li><li><b>Open APIs</b>: REST specifications such as TMF620 Product Catalog Management, TMF622 Product Ordering, TMF629 Customer Management, TMF641 Service Ordering, TMF638 Service Inventory, TMF639 Resource Inventory.</li><li><b>ODA</b>: a component blueprint built on those APIs.</li></ul>In practice they give a common vocabulary and a starting API shape; implementations extend them.', lvl: 'core' },
    { q: 'How do the systems integrate?', a: 'Three styles together. <b>Synchronous APIs</b> behind a gateway for channel interactions (get customer, price cart, submit order). <b>Events</b> on a stream for state changes (order completed, line suspended, payment received) consumed by many systems. <b>Batch files</b> for high-volume or inter-company flows (usage, bill run output, portability, settlement, ledger). The transactional outbox pattern keeps database state and published events consistent.', lvl: 'core' },
    { q: 'How would you design the order data model?', a: 'An order with a client idempotency key, channel, account and overall state. Order items, each with action (add, modify, delete), the target product instance and its own state. A decomposition into service and resource order items linked to their parent. A task table for each orchestration step with attempt count, idempotency key and external reference. An append-only event table for audit. The installed base (product inventory) is updated only when items complete.', lvl: 'deep' },
    { q: 'How do you handle an amendment or cancellation of an in-flight order?', a: 'Check each item against its point of no return. For items before it, stop pending tasks and compensate completed ones in reverse. For items past it, complete them and create a follow-up order. The amendment is itself an order revision with its own idempotency key, so two agents cannot amend at once: use optimistic locking on the order version.', lvl: 'deep' },
    { q: 'What reconciliations would you run across BSS and OSS?', a: 'Active services in inventory versus billed products. Numbers assigned in number management versus numbers on active subscribers in the core. SIMs marked active in inventory versus the core. Orders complete in the order manager versus installed base updates. Usage record counts from network to mediation to rating. Each has an owner, a tolerance and an ageing report; see revenue assurance in <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.', lvl: 'deep' },
    { q: 'How do you migrate customers between billing stacks safely?', a: 'Migrate in waves aligned to bill cycles, just after a bill has been produced. Freeze changes on the wave briefly, convert account, products, balances, instalment plans and promotion schedules, then reconcile counts and money totals. Run a shadow first bill in the new system and compare it with the old system’s expectation. Keep an identifier cross-reference so channels route correctly, and keep a rollback plan per wave.', lvl: 'deep' }
  ],
  code: [
    { title: 'Order decomposition and state (Java)', lang: 'java', code: `import java.util.List;
import java.util.UUID;

enum Action { ADD, MODIFY, DELETE }

record ProductOrderItem(UUID id, String lineId, Action action, String productSpecId) {}
record ServiceOrderItem(UUID id, UUID parentItemId, Action action, String serviceSpecId) {}

sealed interface ItemState {
    record Acknowledged() implements ItemState {}
    record InProgress(String currentStep, boolean pastPointOfNoReturn) implements ItemState {}
    record Held(String reason) implements ItemState {}                 // fallout: waits for retry or a person
    record Completed() implements ItemState {}
    record Cancelled(String reason) implements ItemState {}
    record Failed(String errorCode) implements ItemState {}
}

interface Catalog { List<String> serviceSpecsFor(String productSpecId); }

final class Decomposer {
    private final Catalog catalog;
    Decomposer(Catalog catalog) { this.catalog = catalog; }

    /** Product item -> one service item per service specification, read from the catalog. */
    List<ServiceOrderItem> decompose(ProductOrderItem item) {
        return catalog.serviceSpecsFor(item.productSpecId()).stream()
                .map(spec -> new ServiceOrderItem(UUID.randomUUID(), item.id(), item.action(), spec))
                .toList();
    }

    static boolean canCancel(ItemState s) {
        return switch (s) {
            case ItemState.Acknowledged x -> true;
            case ItemState.Held x         -> true;
            case ItemState.InProgress p   -> !p.pastPointOfNoReturn();
            case ItemState.Completed x    -> false;      // needs a new order
            case ItemState.Cancelled x    -> false;
            case ItemState.Failed x       -> false;
        };
    }
}`, note: 'The decomposer has no product names in code: the mapping is catalog data. The sealed state type forces every caller to decide what a held or in-progress item means.' },
    { title: 'Orders, tasks and outbox (Postgres)', lang: 'sql', code: `CREATE TABLE product_order (
  id               uuid PRIMARY KEY,
  idempotency_key  text        NOT NULL UNIQUE,       -- generated by the channel when the cart is created
  account_id       bigint      NOT NULL,
  channel          text        NOT NULL,              -- STORE, DEALER, WEB, APP, CARE
  state            text        NOT NULL,
  version          int         NOT NULL DEFAULT 0,    -- optimistic lock for amendments
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_item (
  id            uuid PRIMARY KEY,
  order_id      uuid NOT NULL REFERENCES product_order(id),
  line_id       bigint,
  action        text NOT NULL CHECK (action IN ('ADD','MODIFY','DELETE')),
  product_spec  text NOT NULL,
  state         text NOT NULL,
  past_ponr     boolean NOT NULL DEFAULT false
);

CREATE TABLE order_task (                              -- one row per orchestration step
  id            bigserial PRIMARY KEY,
  item_id       uuid NOT NULL REFERENCES order_item(id),
  step          text NOT NULL,                         -- RESERVE_MSISDN, CREATE_SUBSCRIBER, START_BILLING ...
  request_key   text NOT NULL,                         -- idempotency key sent downstream
  state         text NOT NULL CHECK (state IN ('PENDING','SENT','DONE','FAILED','COMPENSATED')),
  attempts      int  NOT NULL DEFAULT 0,
  external_ref  text,
  last_error    text,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, step),
  UNIQUE (request_key)
);

CREATE TABLE outbox (
  id          bigserial PRIMARY KEY,
  aggregate   uuid  NOT NULL,
  type        text  NOT NULL,                          -- OrderCompleted, OrderItemHeld ...
  payload     jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

-- Fallout ageing: what is stuck, why, and for how long.
SELECT t.step, t.last_error, count(*) AS items,
       max(now() - t.updated_at) AS oldest
FROM order_task t
WHERE t.state = 'FAILED'
GROUP BY t.step, t.last_error
ORDER BY items DESC;`, note: 'The unique request_key is what makes a retry safe. The fallout query is the first screen an operations team asks for.' }
  ]
});
