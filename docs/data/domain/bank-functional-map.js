IA.register({
  track: 'domain',
  slug: 'bank-functional-map',
  title: 'Functional map: the core & the layers around it',
  tagline: 'A bank runs hundreds of systems, but its work fits into fewer than seventy <b>functions</b>. Learn the functions, what each one <b>owns</b>, and the order in which a request crosses them. Then any bank’s architecture picture becomes readable, whatever the products are called.',
  tldr: {
    problem: 'Every bank draws its systems differently, with product names nobody outside knows. New engineers learn their own box and cannot say what the boxes next to it are for. Then two systems store the same customer address, and nobody can say which one is right.',
    model: 'Read the bank as <b>layers</b>. Channels take a request. Engagement knows who is asking. Origination turns a stranger into a contract. Processes and integration carry the work. <b>Product processors</b> run the contracts. <b>Shared core services</b> answer the questions every product has: who, what price, what limit, what balance. Finance, risk and financial crime watch all of it. Data and platform sit underneath.',
    hook: 'For any box, ask three questions: <b>what does it do, which data does it own, what does it publish?</b> If you cannot name the data, the box is a channel, a pipe or a copy.',
    facts: [
      { v: '1 owner', l: 'per piece of data and scope. Copies are normal and fine; two owners are an incident waiting for a date' },
      { v: '4 systems', l: 'people mix up: CRM (relationship), core banking (contract and balance), payments hub (payment status), general ledger (totals)' },
      { v: 'Σ core = GL', l: 'the check that ties detail to totals: all customer accounts must add up to the general ledger control account' }
    ]
  },
  intro: {
    what: 'A <b>functional map</b> (also: capability map) shows what a bank must be able to do, without saying which software or department does it. It is the opposite of an inventory of applications. The core banking system is one part of it: the part that keeps customer contracts and the money booked on them. Everything else either brings work to the core, protects it, explains it or reports on it.',
    analogy: { icon: '🏥', title: 'A hospital floor plan', text: 'Reception, triage, wards, laboratory, pharmacy, billing, archive. Each has a job and its own records. A patient crosses many of them, and there is one patient file that all of them refer to. If billing kept its own idea of your blood group, you would worry. Banks have the same problem with addresses, limits and balances.' },
    steps: [
      { t: 'Channels take the request', d: 'Branch, ATM, app, web, contact centre, partner APIs, the banker’s desktop. A channel shows and collects. It should own <b>no business data</b>. Test: if the app is rewritten from zero, does the bank lose any customer money or contract? It must not.' },
      { t: 'Engagement knows the person', d: 'Identity and access, consent, notifications, personalisation, CRM, servicing cases. This layer answers “who is this, what may they do, what do they want?”.' },
      { t: 'Origination makes a contract', d: 'Application, <a href="sanc-kyc-aml.html">KYC</a>, <a href="bank-lending-credit.html">credit decision</a>, documents, signature. Its output is a contract that a product processor can run. After that, origination is finished.' },
      { t: 'Process and integration carry it', d: 'An orchestrator runs the steps, a workflow engine brings in people, an API gateway guards the door, an event log spreads facts, files still move bulk work at night. These layers own process state and messages, not business truth.' },
      { t: 'Product processors run the contracts', d: 'One per kind of product: deposits, loans, mortgages, cards, <a href="bank-payments.html">payments</a>, trade finance, cash management, treasury, trading, custody, wealth. Each owns its contract and its life cycle.' },
      { t: 'Shared core services answer once', d: 'Customer master, product catalogue, pricing, limits, collateral, posting, interest, statements, tax, reference data. In an old core they are modules inside one program. In a newer design they are services that several processors call.' },
      { t: 'Finance, risk and crime control watch', d: 'The <a href="bank-accounts-ledger.html">general ledger</a> gets totals. Risk gets exposures. Screening, monitoring and fraud get payments and names. <a href="bank-regulatory-reporting.html">Reporting</a> gets everything, with lineage.' },
      { t: 'Data and platform hold it up', d: 'The data platform keeps history and copies. The platform gives compute, keys, monitoring and an unchangeable audit log. The fact still belongs to the system that created it.' }
    ],
    widget: 'bank-functional-map-intro',
    terms: [
      ['capability / function', 'Something the bank must be able to do, described without naming a system or a team.'],
      ['system of record', 'The one system whose value wins when two copies differ.'],
      ['system of reference', 'A trusted copy that others read, fed from the system of record.'],
      ['product processor', 'A system that runs the life cycle of one kind of product: loans, cards, securities.'],
      ['core banking system', 'The system of record for accounts, contracts and the entries on them. Usually deposits, often loans, plus shared services.'],
      ['party', 'Any person or organisation the bank deals with: customer, joint owner, guarantor, director, beneficiary. “Customer” is one role of a party.'],
      ['payments hub', 'The system that owns payment orders and their status across all rails.'],
      ['orchestration', 'One component tells the others what to do next. In choreography there is no conductor: each system reacts to events.'],
      ['subledger', 'The detailed accounting records behind one total in the general ledger.'],
      ['BIAN', 'Banking Industry Architecture Network, a not-for-profit association. Its Service Landscape is a public reference map of banking capabilities.'],
      ['service domain', 'BIAN’s building block: one capability with one responsibility and no overlap with the others.'],
      ['control record', 'The business object a service domain looks after through its whole life, such as one customer’s current account arrangement.']
    ]
  },
  visual: {
    title: 'The whole bank on one page',
    caption: 'Eleven layers, 68 blocks. Click a block for its job, the data it owns, its main events, typical software and the page that goes deeper. Choose a journey to see one request travel through the bank, step by step. Choose a view to see what “the core” usually covers, or how the same map looks for a retail, corporate, private or investment bank. The placement is a teaching model: real banks split and merge these blocks in their own way.'
  },
  extras: [
    { id: 'bank-functional-map-bian', title: 'BIAN: the industry’s own map', label: 'BIAN', caption: 'BIAN is the best-known public reference model for bank capabilities. Zoom from the widest grouping down to a service operation, then see what the model is not.' }
  ],
  gotchas: [
    { trap: 'Calling everything behind the app “the core”', why: 'For one person the core is the ledger. For another it is the whole mainframe with loans, cards and the customer file. Projects are planned on that word, and the scope difference can be a factor of five.', fix: 'Ask “which blocks?” and point at the map. Use the view “What the core covers” above, then <a href="bank-core-platforms.html">look inside a core</a>.' },
    { trap: 'CRM as the customer master', why: 'CRM is where people edit customer data, so it feels like the owner. But CRM packages are built for leads and contacts. Legal name, joint ownership, guarantors and tax residence are regulated facts with evidence and history.', fix: 'Let CRM <b>show</b> and <b>request</b> changes. The customer master validates, stores and publishes <code>PartyChanged</code>. Copies are read-only.' },
    { trap: 'Reading balances from the general ledger, or customers from it', why: 'The general ledger holds totals per account code, currency and legal entity. It may be fed once a day. It cannot tell you Ana’s balance, and it was never meant to.', fix: 'Customer money: ask the core. Bank’s financial position: ask the general ledger. Prove every day that the two agree.' },
    { trap: 'Payment status stored in the core', why: 'The core knows that money was debited. It does not know that the payment was held for screening, rejected by the scheme or returned three days later. If the core also keeps a status, two truths exist from the first timeout.', fix: 'The <a href="bank-payments.html">payments hub</a> owns the order and its status. The core owns the entries. They share one reference.' },
    { trap: 'Event log as system of record', why: 'A topic with 7 days of retention cannot answer an auditor’s question about 2019. Even with unlimited retention, a consumer that joins late must rebuild state, and an event published outside the database transaction may be missing.', fix: 'The owner writes its own database and an outbox row in one transaction, then publishes. Consumers may rebuild from the log, but disputes are settled at the owner.' },
    { trap: 'One microservice per box on the map', why: 'The map shows responsibilities, not deployments. Posting, balance and hold belong in one transaction. If they are three services, every card payment needs a distributed transaction or risks an overdraft.', fix: 'Start with the data that must change together. Draw service borders around that. Split later if teams or load demand it.' },
    { trap: 'Business logic in the integration layer', why: 'A small rule in a mapping (“if country is X, change the product code”) is quick to add. After ten years the middleware knows more about products than the product systems, and nobody dares to change it.', fix: 'Pipes translate formats. Decisions live in the owning block or in versioned rules with an owner and tests.' },
    { trap: 'Taking the reference model as the target architecture', why: 'BIAN lists more than three hundred service domains. A mid-sized bank does not need each one as a system, and the list changes between releases: 14.0 marked several payment domains as obsolete and renamed others.', fix: 'Use it as a checklist and a shared vocabulary: did we forget something, do we mean the same thing, does this product cover what the vendor says? Record the release number next to every mapping.' }
  ],
  scenarios: [
    { title: 'Two addresses, one missed letter', symptom: 'A customer moves and tells the contact centre. New card and contract letters still go to the old address. The complaint includes a card used by the new tenant.', cause: 'The agent changed the address in CRM. The card system reads it from the core. Both teams had written “master: us” in their documentation, for the same legal entity and the same date. A nightly sync copied the old core address back into CRM.', fix: 'Immediate: block the card, correct both, check for other customers with differing addresses. Permanent: one owner for party data, CRM sends a change request, the owner publishes an event, and a registry of data ownership is checked by a query (see the SQL tab).', fixCode: `-- which customers differ right now?
SELECT m.party_id, concat_ws(', ', m.street, m.postcode, m.city) AS core_address,
       concat_ws(', ', c.street, c.postcode, c.city) AS crm_address,
       greatest(m.changed_at, c.changed_at) AS last_change
FROM   core_party m
JOIN   crm_contact c USING (party_id)
WHERE  (m.street, m.postcode, m.city) IS DISTINCT FROM (c.street, c.postcode, c.city)
ORDER  BY last_change DESC;`, lang: 'sql' },
    { title: 'A chain of nine calls for one balance', symptom: 'The app’s home screen is slow at 8 in the morning on payday and fails when the marketing system is down.', cause: 'The screen calls the gateway, a customer service, CRM, the offer engine, the core and four more, one after the other. If each of nine calls succeeds 99.9% of the time, the page succeeds only about 99.1% of the time (0.999⁹). A decoration (the offer) can break the main thing (the balance).', fix: 'Separate must-have from nice-to-have. Balance comes from the core or from a clearly dated read copy fed by events. Offers load later, with a short timeout and an empty fallback. Measure the <b>business service</b> (“see my balance”), not each box.' },
    { title: 'New product launched, finance never told', symptom: 'A savings product with a bonus rate goes live. At month end the general ledger has 4 million in a suspense account and the liquidity report is late.', cause: 'The product was configured in the core and in the app. Nobody added the accounting rule, the reporting classification or the liquidity treatment. The map shows them: subledger, general ledger, ALM and regulatory reporting are part of every product.', fix: 'Walk every new product through the map as a checklist before launch, with a named approver per block. In the pipeline, a product version without a complete accounting mapping cannot be published.' },
    { title: 'The orchestrator that became the bank', symptom: 'Opening an account takes 14 steps in a workflow engine. The core team changes a product code, and 60 processes break. Support asks the workflow database what the customer’s credit limit is.', cause: 'For convenience, the process stored copies of limit, address and product terms as process variables. Over time other systems started to read them there. The orchestrator turned into an undocumented system of record.', fix: 'Keep ids and step results in process state, nothing else. Read business data from the owner when a step needs it. Give process data a deletion date. Version processes, so that running ones finish on the version they started with.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A payments hub picks a rail from a rule table. Rules and limits here are this example bank’s own. What does it print?', code: `import java.math.BigDecimal;
import java.time.LocalTime;

public class Main {
    record Order(String ccy, String amount, boolean sameBank, LocalTime at, boolean urgent) {}

    static String route(Order o) {
        BigDecimal amt = new BigDecimal(o.amount());
        if (o.sameBank()) return "BOOK_TRANSFER";                       // no rail needed
        if (!o.ccy().equals("EUR")) return "CORRESPONDENT";
        if (o.urgent() && amt.compareTo(new BigDecimal("100000")) <= 0) return "INSTANT";
        if (o.urgent()) return o.at().isBefore(LocalTime.of(16, 0)) ? "RTGS" : "RTGS_NEXT_DAY";
        return "BATCH_CREDIT_TRANSFER";
    }
    public static void main(String[] a) {
        System.out.println(route(new Order("EUR", "100000.00", false, LocalTime.of(22, 0), true)));
        System.out.println(route(new Order("EUR", "100000.01", false, LocalTime.of(16, 0), true)));
        System.out.println(route(new Order("USD", "50.00", true, LocalTime.of(3, 0), true)));
    }
}`, options: ['INSTANT\nRTGS\nBOOK_TRANSFER', 'INSTANT\nRTGS_NEXT_DAY\nBOOK_TRANSFER', 'INSTANT\nRTGS_NEXT_DAY\nCORRESPONDENT', 'RTGS_NEXT_DAY\nRTGS_NEXT_DAY\nBOOK_TRANSFER'], answer: 1, run: true, expect: 'INSTANT\nRTGS_NEXT_DAY\nBOOK_TRANSFER', explain: '100,000.00 is within the limit (<code>&lt;=</code>) and instant rails work at night. One cent more needs the large-value rail, and 16:00 is not <b>before</b> 16:00, so it waits. The USD payment stays inside the bank: no rail is needed, only two entries. Routing is a hub decision. The core sees one debit in each case.' },
    { kind: 'predict', q: 'Teams reported which data they own and which they copy. The program prints everything that does not have exactly one owner. Output?', code: `import java.util.*;
import java.util.stream.*;

public class Main {
    record Claim(String system, String data, String role) {}

    public static void main(String[] a) {
        var claims = List.of(
            new Claim("CORE", "legal name", "OWNER"), new Claim("CRM", "legal name", "OWNER"),
            new Claim("CORE", "balance", "OWNER"),    new Claim("HUB", "balance", "COPY"),
            new Claim("HUB", "payment status", "OWNER"), new Claim("CRM", "payment status", "COPY"),
            new Claim("CRM", "phone", "COPY"),        new Claim("CORE", "phone", "COPY"));
        Map<String, List<String>> owners = claims.stream().collect(Collectors.groupingBy(
            Claim::data, TreeMap::new,
            Collectors.filtering(c -> c.role().equals("OWNER"),
                Collectors.mapping(Claim::system, Collectors.toList()))));
        owners.forEach((data, sys) -> {
            if (sys.size() != 1) System.out.println(data + " " + sys);
        });
    }
}`, options: ['legal name [CORE, CRM]', 'legal name [CORE, CRM]\nphone []', 'phone []', 'legal name [CORE, CRM]\nphone [CRM, CORE]'], answer: 1, run: true, expect: 'legal name [CORE, CRM]\nphone []', explain: 'Two failures with one check. The legal name has two owners. The phone number has <b>none</b>: two copies and no original, so nobody can say which is right. <code>Collectors.filtering</code> inside <code>groupingBy</code> keeps the empty group. Filtering the stream first would drop “phone” and hide the second problem.' },
    { kind: 'predict', q: 'The core sends balances to the general ledger. A positive balance is money the bank owes. What is printed?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Account(String id, String product, String balance) {}   // + = bank owes the customer

    public static void main(String[] a) {
        var core = List.of(new Account("A1", "CURRENT", "1200.00"), new Account("A2", "CURRENT", "-150.00"),
                           new Account("A3", "SAVINGS", "5000.00"));
        // GL mapping: a positive balance is a deposit, an overdrawn account is a loan
        Map<String, BigDecimal> gl = new TreeMap<>();
        for (Account x : core) {
            BigDecimal b = new BigDecimal(x.balance());
            gl.merge(b.signum() >= 0 ? "2010 deposits" : "1310 overdrafts", b.abs(), BigDecimal::add);
        }
        BigDecimal net = core.stream().map(x -> new BigDecimal(x.balance())).reduce(BigDecimal.ZERO, BigDecimal::add);
        System.out.println(gl + " net=" + net);
    }
}`, options: ['{2010 deposits=6050.00} net=6050.00', '{1310 overdrafts=-150.00, 2010 deposits=6200.00} net=6050.00', '{1310 overdrafts=150.00, 2010 deposits=6200.00} net=6050.00', '{1310 overdrafts=150.00, 2010 deposits=6350.00} net=6200.00'], answer: 2, run: true, expect: '{1310 overdrafts=150.00, 2010 deposits=6200.00} net=6050.00', explain: 'An overdrawn current account is a loan to the customer: an <b>asset</b> of 150. It must not be netted against other people’s deposits. So deposits are 6,200, not 6,050. The core keeps one account number for Ana. The general ledger moves the total from one line to another depending on the sign of the day. This is the classic reason why a simple <code>sum(balance)</code> does not match the general ledger.' },
    { kind: 'concept', q: 'A customer asks: “You debited me yesterday, where is my transfer?” Which system can answer?', options: ['Core banking, it has the debit', 'General ledger', 'Payments hub, it owns the order and its status', 'CRM, it has the customer'], answer: 2, explain: 'The debit proves that money left the account. Whether the payment is waiting for a sanctions decision, was sent, settled or returned is known only by the hub.' },
    { kind: 'concept', q: 'Which block should <b>not</b> hold the only copy of anything the bank needs next year?', options: ['Collateral', 'Mobile app backend', 'KYC file', 'Trade finance'], answer: 1, explain: 'A channel is replaceable. If it is the only holder of a consent, a nickname for an account or a standing order, that data will be lost at the next rewrite. Move it to an owner behind the channel.' },
    { kind: 'concept', q: 'A private bank and a retail bank look at the same map. Which pair of blocks grows most in importance for the private bank?', options: ['ATM and cards', 'Wealth & portfolio, and collateral', 'Branch and notifications', 'Files and tax'], answer: 1, explain: 'Private banking earns on portfolios and lends against them. <a href="bank-wealth-management.html">Lombard loans</a> need daily collateral values. Tax also matters more, but file transfer does not.' },
    { kind: 'concept', q: 'In BIAN’s terms, what is “Current Account Fulfillment Arrangement”?', options: ['A business domain', 'A database table that every bank must create', 'The control record of the Current Account service domain', 'A microservice'], answer: 2, explain: 'The control record is the object the service domain is responsible for from start to end. The name combines what is handled (Current Account) with the kind of artefact its work pattern produces (a fulfillment arrangement). How you store it is your decision.' },
    { kind: 'concept', q: 'Opening an account fails at the last step because the card system is down. What should the process do with the KYC evidence and the party record already created?', options: ['Delete both, the saga must restore the old state', 'Keep both and either retry the card later or close only what must be closed', 'Roll back with a two-phase commit', 'Start again from the first step'], answer: 1, explain: 'Compensation is a business decision, not a database rollback. Evidence of a check that took place usually has to be kept. A missing card is a reason to retry, not to throw the customer out. Decide per step: undo, keep or retry.' }
  ],
  interview: [
    { q: 'Draw me the systems of a bank on a whiteboard.', a: '<p>Draw seven lines, top to bottom, and say one sentence for each. (1) <b>Channels</b>: app, web, branch, partner APIs. (2) <b>Engagement and origination</b>: identity, CRM, KYC, credit decision. (3) <b>Process and integration</b>: orchestrator, API gateway, event log, files. (4) <b>Product processors</b>: accounts, loans, cards, payments, securities. (5) <b>Shared core services</b>: customer, product, price, limit, posting, interest. (6) <b>Control</b>: general ledger, risk, financial crime, reporting. (7) <b>Data and platform</b>.</p><p>Then trace one payment through it. A journey convinces more than boxes.</p>', fu: 'Where was your system, and which data did it own?', lvl: 'core' },
    { q: 'Core banking, general ledger, payments hub, CRM: explain the difference.', a: '<div class="tscroll"><table class="t"><tr><th>System</th><th>Question it answers</th><th>Owns</th><th>Grain</th><th>Rhythm</th></tr><tr><td>Core banking</td><td>What does this customer have with us, and how much?</td><td>Contract, entries, holds, accrued interest</td><td>One account, one entry</td><td>Real time, plus end of day</td></tr><tr><td>General ledger</td><td>What is the bank’s financial position?</td><td>Chart of accounts, totals, closed periods</td><td>Account code, currency, legal entity, cost centre</td><td>Mostly batch, closes monthly</td></tr><tr><td>Payments hub</td><td>Where is this payment?</td><td>Payment order, route, status, repair history</td><td>One payment</td><td>Real time, all day and night</td></tr><tr><td>CRM</td><td>What do we know about this relationship?</td><td>Contacts, meetings, opportunities, campaigns</td><td>One relationship</td><td>Office hours, people</td></tr></table></div><p>Links: hub and core share the payment reference. Core and general ledger share control accounts. CRM and core share the party id.</p>', lvl: 'core' },
    { q: 'What is the difference between a system of record and a copy, and why do banks care so much?', a: '<p>The system of record is the one whose value wins in a dispute. Copies exist for speed, search and analysis. Trouble starts when somebody <b>writes</b> to a copy, or when a copy has no date, so a reader cannot tell that it is old.</p><p>Banks care because regulators ask how a reported number was built, because customers have legal claims on balances, and because fixing a wrong copy without knowing the owner brings the error back the next night.</p>', fu: 'How would you find two owners of the same data? (Collect claims per system, entity, scope and period, then self-join on overlapping OWNER claims. See the SQL tab.)', lvl: 'core' },
    { q: 'What belongs in the core and what should stay outside?', a: '<p>Inside: things that must change together, correctly, with an audit trail. That is contract, entry, balance, hold, interest. Often also product parameters and limits used at booking time.</p><p>Outside: everything that changes quickly or for one channel only. Screens, onboarding flows, offers, analytics, notification texts, payment routing. A small stable core with events and APIs is easier to replace. The way to get there is described in <a href="bank-core-modernisation.html">Modernising the core</a>.</p>', fu: 'Where do you put pricing? (Rate calculation for interest is near the core. Negotiated discounts across products belong in a shared pricing service.)', lvl: 'core' },
    { q: 'How do retail, corporate, private and investment banks differ on this map?', a: '<div class="tscroll"><table class="t"><tr><th></th><th>Retail</th><th>Corporate</th><th>Private & wealth</th><th>Investment bank</th></tr><tr><td>Unit of business</td><td>Account</td><td>Client group and credit line</td><td>Portfolio</td><td>Trade</td></tr><tr><td>Strong blocks</td><td>App, cards, payments, fraud, mortgages</td><td>Cash management, trade finance, limits, collateral</td><td>CRM, wealth, custody, Lombard collateral, tax</td><td>Trading, settlement, market data, risk, trade reporting</td></tr><tr><td>Weak blocks</td><td>Trade finance, trading</td><td>ATM, cards for persons</td><td>ATM, mass campaigns</td><td>Branch, cards, retail deposits</td></tr><tr><td>Engineering problem</td><td>Volume and availability</td><td>Entitlements, files, hierarchies of companies</td><td>Rules per client and country</td><td>Latency, valuation, reconciliation</td></tr></table></div><p>Shared by all four: customer master, posting, general ledger, risk, sanctions, reporting. Use the views in the visual to see it.</p>', lvl: 'core' },
    { q: 'Orchestration or choreography for a banking process?', a: '<p><b>Orchestration</b> when the bank must be able to say where a case stands: onboarding, mortgage, account closure. One component holds the state, the deadlines and the compensation. <b>Choreography</b> for reactions that nobody waits for: notify, update CRM, load the data platform.</p><p>A usual mix: the orchestrator drives the steps that must succeed, and the owners publish events for everyone else. Each step call carries an idempotency key built from process id and step, because the orchestrator will retry. See the Java tab.</p>', fu: 'What if a compensation fails too? (Retry it, then raise a task for a person. A process may end as “needs repair”, never as silently half done.)', lvl: 'deep' },
    { q: 'What is BIAN and how is it structured?', a: '<p>The Banking Industry Architecture Network is a not-for-profit association of banks, vendors and others. It publishes a <b>Service Landscape</b>, a reference map of what a bank does. Three levels: <b>business area</b>, <b>business domain</b>, <b>service domain</b>. The first two are ways to group and lay out. The service domain is the real unit: one capability, no overlap.</p><p>Each service domain manages one type of <b>control record</b> through its life. Actions such as initiate, update or retrieve on that record are <b>service operations</b>, published as <b>semantic APIs</b>. BIAN also offers business scenarios that show how domains work together, and business object models with links to ISO 20022.</p>', lvl: 'core' },
    { q: 'What is the current BIAN release and how many service domains does it have?', a: '<p>As of December 2026 the latest release I found is <b>Service Landscape 14.0</b>. The release notes are dated February 2026 and the trade press reported it in March 2026. Some pages on bian.org still showed 13.0 (June 2025) in search results.</p><p>14.0 focused on tidying: fewer unnecessary operations, more links to ISO 20022, large changes in payments, three added domains around insurance. Seven domains are marked obsolete, among them Payment Execution and Payment Order, with replacements such as Payment Settlement announced.</p><p>On the count, be careful. BIAN itself stated 322 completed service domains for release 11.0. For 14.0 secondary sources give 328 and 340, and I could not open the release notes to settle it. In an interview say “a bit over three hundred, depending on the release”.</p>', lvl: 'deep' },
    { q: 'How would you use BIAN in a real project, and where does it stop helping?', a: '<ul><li><b>Good for:</b> a shared vocabulary between bank and vendors, a completeness check, a neutral grid to place applications on and find duplicates, names for APIs and events.</li><li><b>Not for:</b> deciding team structure, cutting microservices one to one, choosing a product, defining error handling or performance.</li></ul><p>A practical first step: map your 50 most important applications to service domains. Domains with four applications are a consolidation topic. Domains with none are either outsourced or forgotten.</p>', fu: 'Two applications map to the same service domain. Is that wrong? (Not always: two countries or two legal entities can be fine. Two owners of the same record in the same scope are not.)', lvl: 'deep' },
    { q: 'Which functions are real time and which are batch, and is batch dying?', a: '<p>Real time: login, authorisation, fraud, payment, posting, limits. Batch: interest, statements, clearing files, general ledger close, most returns. Batch is not a sign of age. Interest on an end-of-day balance is a daily calculation by definition, and a clearing file is a contract between banks.</p><p>What disappears is the batch <b>window</b> in which customers cannot be served. In the euro area, banks have had to be able to receive instant payments since January 2025 and to send them since 9 October 2025, so the ledger has to accept entries at any hour. How a core handles that is on the <a href="bank-core-platforms.html">next page about cores</a>.</p>', lvl: 'deep' },
    { q: 'A new regulation says that customers may set their own payment limit. Which blocks change?', a: '<p>Use the map as an impact checklist. <b>Channels</b>: a screen in app, web and contact centre. <b>Identity</b>: strong authentication to raise a limit. <b>Limits</b>: own the value, with history and valid-from. <b>Payments hub</b>: check it before sending. <b>Notifications</b>: confirm the change. <b>Servicing</b>: a script for “my payment was refused”. <b>Audit log</b>: who changed it and when. <b>Fraud</b>: a sudden limit increase is a signal. <b>Product catalogue</b>: a default per product.</p><p>Most people list the screen and the hub. The value of the map is the other seven.</p>', lvl: 'core' },
    { q: 'Where do AI agents fit on this map?', a: '<p>As <b>users and helpers of blocks, not as owners</b>. An agent may read documents in origination, draft an answer for a case, explain a reconciliation break or search policies. It calls the same APIs with its own identity, limited rights and a log. The limit is still kept by the limit service and the entry is still written by the ledger.</p><p>A useful design rule: an agent proposes, a deterministic service checks and books, and a person approves what cannot be undone. What is live today is covered in <a href="bank-tech-landscape.html">Bank technology now</a>.</p>', lvl: 'deep' },
    { q: 'You join a bank next Monday. How do you learn its landscape in two weeks?', a: '<ol><li>Pick three journeys: open an account, send a payment, month-end close.</li><li>For each step ask which system, which data it owns, which event or file leaves it, and what happens when it is down.</li><li>Write the answers on this map. Empty and crowded blocks are your questions for week two.</li><li>Read the list of daily reconciliations. It shows where two systems hold the same truth, and which of them people do not trust.</li><li>Read the last ten major incidents. They follow the borders between blocks.</li></ol>', lvl: 'core' },
    { q: 'Where do the facts on this page come from?', a: '<p>The layers and ownership rules are standard industry practice, arranged for teaching. They are not one official model. Date-sensitive points were checked by web search in December 2026. I read <b>search extracts</b>, not the full documents: bian.org could not be opened from the working environment.</p><ul class="sources"><li><a href="https://bian.org/wp-content/uploads/2026/02/BIAN-v14.0-Release-Notes-v1.0_-Final-Version.pdf" target="_blank" rel="noopener">BIAN v14.0 release notes</a> (February 2026): focus, obsolete and renamed domains</li><li><a href="https://bian.org/news-room/bian-unveils-new-service-landscape-14-0-to-accelerate-ai-ready-banking-architecture/" target="_blank" rel="noopener">BIAN news on 14.0</a> and <a href="https://cfotech.co.uk/story/bian-updates-banking-model-with-iso-20022-ai-focus" target="_blank" rel="noopener">CFOtech report</a> (March 2026)</li><li><a href="https://bian.org/deliverables/service-landscape/" target="_blank" rel="noopener">BIAN Service Landscape page</a> (showed 13.0, June 2025, in the extract)</li><li><a href="https://bian.org/deliverables/service-landscape/bian-service-landscape-11-0/" target="_blank" rel="noopener">BIAN Service Landscape 11.0</a>: 322 service domains</li><li><a href="https://digital-portfolio.opengroup.org/archimate-bian/latest/01-doc/chap03.html" target="_blank" rel="noopener">The Open Group: ArchiMate and BIAN, version 7.0</a>: levels, functional patterns, control record naming</li><li><a href="https://www.fusion5.com/au/integration-services/blogs/bian-banking-architecture-2026" target="_blank" rel="noopener">Fusion5</a> (340) and a <a href="https://www.servicenow.com/community/financial-services-special/bridging-bian-and-servicenow-csdm-a-discussion-paper-for/ta-p/3547345" target="_blank" rel="noopener">ServiceNow community paper</a> (328): the two conflicting counts for the current model</li><li><a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB: Instant Payments Regulation timeline</a></li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Who owns what? (Postgres)', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE app_system (
  code text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('PACKAGE','IN_HOUSE','SAAS'))
);
CREATE TABLE data_entity (
  code       text PRIMARY KEY,          -- PARTY.LEGAL_NAME, ACCOUNT.BALANCE ...
  capability text NOT NULL,             -- block on the map that should own it
  meaning    text NOT NULL
);

-- What each team SAYS. No constraint yet: the point is to find the disagreements.
CREATE TABLE data_claim (
  system_code text NOT NULL REFERENCES app_system(code),
  entity_code text NOT NULL REFERENCES data_entity(code),
  scope       text NOT NULL,            -- legal entity or business line
  role        text NOT NULL CHECK (role IN ('OWNER','COPY','DERIVED')),
  validity    daterange NOT NULL DEFAULT daterange(current_date, NULL),
  PRIMARY KEY (system_code, entity_code, scope, validity)
);

-- 1. Two systems claim to own the same data, in the same scope, at the same time.
SELECT a.entity_code, a.scope, a.system_code AS claims_1, b.system_code AS claims_2,
       a.validity * b.validity AS overlap
FROM   data_claim a
JOIN   data_claim b
       ON  b.entity_code = a.entity_code AND b.scope = a.scope
       AND b.system_code > a.system_code           -- each pair once
       AND b.validity && a.validity                -- periods overlap
WHERE  a.role = 'OWNER' AND b.role = 'OWNER'
ORDER  BY a.entity_code, a.scope;

-- 2. The opposite hole: data that is copied around, but nobody owns today.
SELECT c.entity_code, c.scope, string_agg(c.system_code, ', ' ORDER BY c.system_code) AS copies_in
FROM   data_claim c
WHERE  c.validity @> date '2026-12-01'
GROUP  BY c.entity_code, c.scope
HAVING count(*) FILTER (WHERE c.role = 'OWNER') = 0;

-- 3. After the owners have agreed, make the rule impossible to break.
-- ALTER TABLE data_claim ADD CONSTRAINT one_owner
--   EXCLUDE USING gist (entity_code WITH =, scope WITH =, validity WITH &&)
--   WHERE (role = 'OWNER');`, note: 'Tested on PostgreSQL 16. Load the claims first, then fix the conflicts, then add the exclusion constraint: from that day a second owner for the same data, scope and period is rejected by the database. Note the <b>scope</b> column. Two owners in two legal entities can be correct, and a planned handover on 1 July is two periods that touch, not a conflict.' },
    { title: 'Opening an account across blocks (Java)', lang: 'java', code: `import java.util.*;
import java.util.function.*;

public class Main {
    // One step of a journey: which block does it, and how to undo it.
    record Step(String block, Function<Ctx, String> run, BiConsumer<Ctx, String> undo) {}

    /** Process state only: ids of things that other systems own. Persisted after every step. */
    static final class Ctx {
        final String processId; final Map<String, String> refs = new LinkedHashMap<>();
        Ctx(String processId) { this.processId = processId; }
        String key(String block) { return processId + ":" + block; }   // idempotency key per step
    }
    sealed interface Outcome permits Done, Failed {}
    record Done(Map<String, String> refs) implements Outcome {}
    record Failed(String at, String reason, List<String> undone) implements Outcome {}

    static Outcome run(Ctx ctx, List<Step> journey) {
        var completed = new ArrayDeque<Step>();
        for (Step s : journey) {
            if (ctx.refs.containsKey(s.block())) { completed.push(s); continue; }  // resume after a crash
            try {
                ctx.refs.put(s.block(), s.run().apply(ctx));                        // then: save ctx
                completed.push(s);
            } catch (RuntimeException e) {
                var undone = new ArrayList<String>();
                for (Step c : completed) {                                          // newest first
                    if (c.undo() == null) continue;                                 // kept on purpose
                    c.undo().accept(ctx, ctx.refs.get(c.block()));
                    undone.add(c.block());
                }
                return new Failed(s.block(), e.getMessage(), undone);
            }
        }
        return new Done(ctx.refs);
    }

    public static void main(String[] a) {
        List<Step> openAccount = List.of(
            new Step("KYC",     c -> "kyc-81",  null),                              // evidence must be kept
            new Step("PARTY",   c -> "pty-12",  null),                              // stays as a prospect
            new Step("ACCOUNT", c -> "acc-77",  (c, id) -> System.out.println("close " + id)),
            new Step("ACCESS",  c -> "usr-5",   (c, id) -> System.out.println("revoke " + id)),
            new Step("CARD",    c -> { throw new IllegalStateException("card system down"); }, null));
        System.out.println(run(new Ctx("open-2026-0001"), openAccount));
    }
}`, note: 'Prints <code>revoke usr-5</code>, <code>close acc-77</code> and a failure at CARD. In Spring the same shape is a state row per process plus an outbox, or a workflow engine that persists each step. Two decisions matter more than the tool: which steps are undone, and which are kept on purpose (KYC evidence, the party record).' }
  ]
});
