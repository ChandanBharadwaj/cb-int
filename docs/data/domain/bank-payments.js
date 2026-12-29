IA.register({
  track: 'domain',
  slug: 'bank-payments',
  title: 'Payments, clearing & settlement',
  tagline: 'A payment is three separate things: a <b>message</b> that says who should be paid, <b>clearing</b> that works out who owes whom, and <b>settlement</b> that actually moves money between banks. SWIFT only does the first. Money moves only as <b>ledger entries</b>: at a central bank, or on accounts banks hold with each other.',
  tldr: {
    problem: 'People imagine money travelling down a wire. Then they cannot explain why a cross-border payment takes two days, where a fee was deducted, why a “sent” payment has not arrived, or what a duplicate actually costs.',
    model: 'Inside one bank, a payment is a book transfer. Between two banks it needs a <b>settlement asset</b> both trust: <b>central bank money</b> (accounts at the central bank, moved by an RTGS system or by a netting system that settles there) or <b>commercial bank money</b> (nostro/vostro accounts at a correspondent). Messages (SWIFT MT, ISO 20022) only instruct those ledger movements.',
    hook: 'For any payment ask three questions: <b>which message</b> carried the instruction, <b>where</b> did it settle (whose ledger changed), and <b>when</b> was it final. If you can answer those you understand the rail.',
    facts: [
      { v: 'Nov 2025', l: 'end of the MT / ISO 20022 coexistence period for cross-border payment instructions on SWIFT: pacs.008 and pacs.009 replace MT103 and MT202' },
      { v: '10 s', l: 'target time for a SEPA Instant Credit Transfer to reach the payee’s account, 24 hours a day, every day' },
      { v: '34', l: 'maximum length of an IBAN; a BIC has 8 or 11 characters; a UETR is a 36-character UUID' }
    ]
  },
  intro: {
    what: 'A payment system lets a payer’s bank tell a payee’s bank “credit this account” and makes sure the payee’s bank really receives the money. Domestic systems are run or overseen by central banks. Across borders there is no shared central bank, so banks use accounts with each other: correspondent banking.',
    analogy: { icon: '🧾', title: 'A restaurant tab between friends', text: 'Friends who eat out together can pay each other back after every meal (gross, immediate) or write the amounts down and settle the difference once a month (netting). Texting “I owe you 20” is the message. Agreeing the monthly total is clearing. Handing over cash is settlement. Only the last one makes anyone richer.' },
    steps: [
      { t: 'Initiation', d: 'The customer instructs the bank through e-banking, a file or an API. Companies send ISO 20022 <code>pain.001</code>. The bank validates format, account, balance and limits.' },
      { t: 'Screening', d: 'Before anything leaves, the payment is checked for sanctions and fraud. A hit stops the payment until an analyst decides. See <a href="sanc-screening.html">The screening pipeline</a>.' },
      { t: 'Routing', d: 'The bank picks a rail by currency, amount, urgency and where the payee’s bank is reachable: instant scheme, batch clearing, RTGS, or a correspondent.' },
      { t: 'Clearing', d: 'Messages are exchanged and obligations calculated. In a net system the operator adds up everything each bank sends and receives in a cycle and produces one net position per bank.' },
      { t: 'Settlement', d: 'Central bank accounts are debited and credited: per payment in an RTGS (real-time gross settlement), or per net position at the end of a cycle. After this the payment is <b>final</b>.' },
      { t: 'Credit and reporting', d: 'The payee’s bank credits the customer and reports it (<code>camt.054</code> notification, <code>camt.053</code> end-of-day statement). The payer’s bank receives a status (<code>pacs.002</code>).' }
    ],
    widget: 'bank-payments-intro',
    terms: [
      ['RTGS', 'Real-time gross settlement: each payment settles individually and finally in central bank money. Fedwire (US), T2 (euro area), CHAPS (UK), SIC (Switzerland).'],
      ['DNS', 'Deferred net settlement: payments are collected, netted, and only net positions settle. Classic ACH systems; SEPA Credit Transfer clearing.'],
      ['central bank money', 'Balances on accounts at the central bank. The safest settlement asset: the central bank cannot default in its own currency.'],
      ['correspondent bank', 'A bank that holds accounts for other banks and makes payments on their behalf in its currency.'],
      ['ISO 20022', 'The XML-based financial messaging standard. Families: pain (customer to bank), pacs (bank to bank), camt (cash management and reporting).'],
      ['UETR', 'Unique End-to-end Transaction Reference: a UUID that stays on the payment across every bank in the chain.'],
      ['cut-off time', 'The latest time an instruction can be accepted for processing with today’s value date.'],
      ['finality', 'The point after which a settlement cannot be unwound, even if a participant fails.']
    ]
  },
  visual: {
    title: 'A cross-border USD payment, hop by hop',
    caption: 'Alice in Germany pays Bob in Singapore 1,000 USD. Neither of their banks has a US central bank account, so each uses a correspondent in New York. Step through: every hop shows the message that travels and the ledger entries it causes. Watch which balances change. No dollars ever leave the United States; only who owns them changes.'
  },
  gotchas: [
    { trap: '“SWIFT sent the money”', why: 'SWIFT is a secure messaging network and a standards body. It holds no accounts and moves no funds. A SWIFT message is an instruction to debit and credit accounts that banks hold with each other or at a central bank.', fix: 'Say: “the instruction went over SWIFT; settlement happened on the correspondent’s books and across Fedwire”.' },
    { trap: 'Treating a timeout as a failure and resending', why: 'The first instruction may have been executed. A resend with a new reference is a second payment. Getting money back needs a recall that the receiving side may refuse if the funds are already credited and spent.', fix: 'Keep one end-to-end identifier (UETR, end-to-end id) for the life of the payment, make submission idempotent on it, and resolve unknown outcomes with a status enquiry or the tracker before any retry.' },
    { trap: 'Assuming instant payments can be pulled back', why: 'Instant schemes credit the payee within seconds and the payment is irrevocable for the payer. There is no window in which to cancel, which is exactly why fraudsters prefer them. More on scams and payee checks in <a href="bank-cards-open-banking.html">payment fraud</a>.', fix: 'All controls must run <b>before</b> release and inside the time budget: sanctions and fraud scoring in milliseconds, confirmation of payee, limits. A recall is a request, not a right.' },
    { trap: 'Forgetting cut-offs, calendars and time zones', why: 'A USD payment instructed in Zurich at 02:00 on Saturday (20:00 on Friday in New York, after Fedwire has closed) cannot settle over Fedwire until Monday. Opening hours also change: the Fed has decided to run Fedwire 22 hours a day, six days a week, but I found no firm start date. Each currency has its own holiday calendar. The value date is the later of “our next business day” and “their next business day”.', fix: 'Compute value dates with per-currency calendars and scheme cut-offs. Store instants in UTC and business dates separately.' },
    { trap: 'Squeezing structured data into free text', why: 'ISO 20022 carries structured parties, addresses, purpose codes and remittance information. Truncating or concatenating them into old MT-style lines loses data that screening, reconciliation and regulators (the travel rule: payer and payee details must travel with the payment) rely on. Free-text addresses are due to disappear: a <b>hybrid</b> address needs at least town and country in their own fields. Swift planned this for November 2026 and postponed it in August 2026. As of December 2026, its usage guidelines are to require a structured or hybrid address from <b>20 November 2027</b>, at first without technical rejection; the full removal of free text has no date yet. The US Fedwire release with the matching change moved to November 2027.', fix: 'Keep the canonical payment model ISO 20022-native. Collect town and country as separate fields now, and keep the cut-off date as configuration. Map to legacy formats only at the edge, and test for truncation.' },
    { trap: 'Ignoring who pays the charges', why: 'Cross-border payments carry a charge option: <code>SHA</code> (shared), <code>OUR</code> (payer pays all), <code>BEN</code> (payee pays). With SHA or BEN an intermediary may deduct its fee, so 1,000 sent arrives as 985 and an invoice stays partly unpaid.', fix: 'Carry the charge bearer and each deducted charge in the message, reconcile on instructed amount as well as settled amount, and tell the customer which option applies.' },
    { trap: 'Netting hides credit risk', why: 'In deferred net settlement, banks often credit customers before the net position has settled. If a participant fails before settlement, others are exposed.', fix: 'This is why high-value payments use RTGS, and why net systems use prefunding, collateral, limits or loss-sharing rules. Know which model your rail uses.' }
  ],
  scenarios: [
    { title: 'The same payment file is sent twice', symptom: 'A corporate customer complains that 1,200 salary payments were debited twice. Operations sees two bulk files with different file names and identical content, one hour apart.', cause: 'The customer’s system retried after a timeout on the acknowledgement. The bank checked duplicates by file name only.', fix: 'Recall the second batch immediately (in SEPA a recall can be requested within 10 banking days for duplicates and technical errors; the payee bank must agree). Permanent: duplicate detection on message id, on a hash of the content, and per transaction on (debtor account, end-to-end id, amount, date) within a window, with a hold-and-confirm queue for suspected duplicates.', fixCode: `CREATE UNIQUE INDEX payment_dedup
  ON payment (debtor_account, end_to_end_id, amount, currency, requested_execution_date);

INSERT INTO payment (id, uetr, debtor_account, end_to_end_id, amount, currency, requested_execution_date, status)
VALUES ($1, $2, $3, $4, $5, $6, $7, 'RECEIVED')
ON CONFLICT (debtor_account, end_to_end_id, amount, currency, requested_execution_date) DO NOTHING
RETURNING id;      -- no row returned = suspected duplicate: route to the duplicate-check queue
-- SEPA sends 'NOTPROVIDED' when the payer gave no end-to-end id: exclude it from the index, check it separately`, lang: 'sql' },
    { title: 'A cross-border payment “disappears” for three days', symptom: 'The payer was debited on Monday. On Thursday the beneficiary still has nothing. The payer’s bank says “it left us”.', cause: 'An intermediary bank stopped the payment in its sanctions filter because of a name in the remittance text and is waiting for an answer to its request for information. Nobody at the first bank looked at the tracker.', fix: 'Look up the UETR in the gpi tracker to see which bank holds the payment and why, answer the request for information, and inform the customer. Systems: subscribe to tracker status updates and raise an alert when a payment has not reached the final status within the expected time. Background: <a href="sanc-case-management.html">Alerts, cases & audit</a>.' },
    { title: 'Missed cut-off drains liquidity', symptom: 'A treasury payment to fund the EUR nostro is released at 18:05. The account goes overdrawn overnight and the correspondent charges penalty interest.', cause: 'The RTGS customer-payment cut-off had passed. The payment queued for the next business day, while outgoing payments already executed by the correspondent were debited today.', fix: 'Model cut-offs per rail and currency as data, warn before release, forecast nostro balances intraday from pending items, and fund early. Monitor queue age, not only failures.' },
    { title: 'Instant payments rejected at peak', symptom: 'On the last working day of the month, a share of incoming instant payments is rejected with a timeout reason code. Customers see payments bounce.', cause: 'The inbound path calls fraud scoring, the core banking posting and a notification synchronously. Under month-end load the 95th percentile exceeded the scheme’s time limit, so the scheme timed the payments out.', fix: 'Give each step a time budget, make posting a short idempotent transaction, move notification off the critical path, load-test at peak multiples, and reject early with a clear code instead of answering late. Reconcile timed-out payments: “we posted but the scheme rejected” must be reversed automatically.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five payments between three banks go through a net settlement cycle. What are the gross value and each bank’s net position (positive = receives)?', code: `import java.util.*;

public class Main {
    record Pay(String from, String to, long amount) {}

    public static void main(String[] a) {
        List<Pay> cycle = List.of(
            new Pay("A", "B", 100), new Pay("B", "C", 60), new Pay("C", "A", 80),
            new Pay("A", "C", 30),  new Pay("B", "A", 50));
        long gross = 0;
        Map<String, Long> net = new TreeMap<>();
        for (Pay p : cycle) {
            gross += p.amount();
            net.merge(p.from(), -p.amount(), Long::sum);
            net.merge(p.to(), p.amount(), Long::sum);
        }
        long settled = net.values().stream().filter(v -> v > 0).mapToLong(Long::longValue).sum();
        System.out.println(gross + " " + net + " " + settled);
    }
}`, options: ['320 {A=0, B=-10, C=10} 10', '320 {A=-130, B=-110, C=-80} 0', '320 {A=0, B=10, C=-10} 10', '160 {A=0, B=-10, C=10} 320'], answer: 0, run: true, expect: '320 {A=0, B=-10, C=10} 10', explain: 'A sends 130 and receives 130: net 0. B receives 100, sends 110: −10. C receives 90, sends 80: +10. Payments worth <b>320</b> settle with a single movement of <b>10</b> from B to C. That is the liquidity saving of netting; the price is that nothing is final until the cycle settles.' },
    { kind: 'predict', q: 'IBAN check digits use ISO 7064 mod 97-10: move the first four characters to the end, replace letters with numbers (A=10 … Z=35), and the number mod 97 must be 1. Which of these two IBANs pass?', code: `import java.math.BigInteger;

public class Main {
    static boolean valid(String iban) {
        String s = iban.replace(" ", "").toUpperCase();
        String moved = s.substring(4) + s.substring(0, 4);
        StringBuilder digits = new StringBuilder();
        for (char c : moved.toCharArray())
            digits.append(Character.isLetter(c) ? String.valueOf(c - 'A' + 10) : String.valueOf(c));
        return new BigInteger(digits.toString()).mod(BigInteger.valueOf(97)).intValue() == 1;
    }
    public static void main(String[] a) {
        System.out.println(valid("DE89 3704 0044 0532 0130 00") + " " + valid("DE89 3704 0044 0532 0103 00"));
    }
}`, options: ['true true', 'true false', 'false true', 'false false'], answer: 1, run: true, expect: 'true false', explain: 'The first is the standard German example IBAN and passes. In the second, two digits are swapped (30 → 03); mod 97 catches all single-character errors and almost all transpositions. A valid check digit only proves the IBAN is well formed, not that the account exists or belongs to the named payee.' },
    { kind: 'predict', q: 'A payment gateway receives four submissions. Two share a UETR because the client retried after a timeout. How many payments are created and what does the retry get back?', code: `import java.util.*;

public class Main {
    record Result(String paymentId, boolean created) {}
    static Map<String, String> byUetr = new HashMap<>();
    static int seq = 0;

    static Result submit(String uetr) {
        String fresh = "PAY-" + (seq + 1);
        String existing = byUetr.putIfAbsent(uetr, fresh);
        if (existing != null) return new Result(existing, false);
        seq++;
        return new Result(fresh, true);
    }
    public static void main(String[] a) {
        submit("11111111-aaaa");
        Result first = submit("22222222-bbbb");
        submit("33333333-cccc");
        Result retry = submit("22222222-bbbb");
        System.out.println(byUetr.size() + " " + first.paymentId() + " " + retry.paymentId() + " " + retry.created());
    }
}`, options: ['4 PAY-2 PAY-4 true', '3 PAY-2 PAY-2 false', '3 PAY-2 PAY-4 false', '3 PAY-2 null false'], answer: 1, run: true, expect: '3 PAY-2 PAY-2 false', explain: '<code>putIfAbsent</code> returns the existing value for a known key. The retry maps to the original payment <b>PAY-2</b> and creates nothing. In production the map is a unique constraint in the database, so it also holds across instances and restarts.' },
    { kind: 'concept', q: 'Which statement about RTGS and deferred net settlement is correct?', options: ['RTGS needs less liquidity than netting', 'RTGS settles each payment individually and finally; netting needs less liquidity but settles later', 'Netting gives immediate finality', 'RTGS is only used for retail payments'], answer: 1, explain: 'Gross settlement removes settlement risk between banks but each payment must be funded in full. Netting saves liquidity but leaves exposure until the cycle settles. That is why RTGS carries high-value and time-critical payments.' },
    { kind: 'concept', q: 'A Swiss bank must pay USD to a bank in Brazil. Neither is a direct participant in a US payment system. How does the money move?', options: ['SWIFT transfers the dollars', 'Through USD correspondents: each bank’s account at a US bank is debited or credited, and the US banks settle between themselves', 'The two central banks swap currencies', 'It is converted to CHF and BRL and sent directly'], answer: 1, explain: 'Dollars stay on the books of US banks and the Federal Reserve. The Swiss bank’s nostro in New York is debited, the US correspondents settle (book transfer, CHIPS or Fedwire), and the Brazilian bank’s nostro is credited.' },
    { kind: 'concept', q: 'Which ISO 20022 message does a <b>company</b> send to its bank to initiate credit transfers?', options: ['pacs.008', 'pain.001', 'camt.053', 'pacs.002'], answer: 1, explain: '<code>pain.001</code> = customer credit transfer initiation. <code>pacs.008</code> is the bank-to-bank customer credit transfer, <code>pacs.002</code> a status report, <code>camt.053</code> the account statement.' },
    { kind: 'concept', q: 'A bank sends a pacs.008 directly to the beneficiary bank and settles through correspondents with a separate message. What is that second message and what is the method called?', options: ['pain.002, serial method', 'pacs.009 COV, cover method', 'camt.054, direct debit', 'pacs.004, return'], answer: 1, explain: 'In the <b>cover method</b> the customer details go straight to the beneficiary bank while a bank-to-bank transfer (<code>pacs.009 COV</code>, formerly MT202 COV) moves the funds through the correspondents. The cover message must carry the underlying parties so intermediaries can screen them.' },
    { kind: 'concept', q: 'Where must sanctions screening sit for an outgoing instant payment?', options: ['After settlement, in the end-of-day batch', 'Before release, inline, within the scheme’s time limit', 'Only at the beneficiary bank', 'It is not required for instant payments'], answer: 1, explain: 'Once released an instant payment is final within seconds. Controls have to run before release and fast. Note that in the EU, since 2025, banks screen their <b>customers</b> against EU sanctions lists at least daily for euro instant payments instead of screening each transaction; other lists and other rails still need transaction screening. Check the current rule for your jurisdiction.' }
  ],
  interview: [
    { q: 'Explain messaging, clearing and settlement.', a: '<p><b>Messaging</b>: transmitting the payment instruction (SWIFT, a scheme network, an API). <b>Clearing</b>: validating and exchanging instructions and calculating what each participant owes or is owed, often with netting. <b>Settlement</b>: discharging those obligations by moving a settlement asset, normally balances at the central bank. A payment is only final after settlement.</p>', lvl: 'core' },
    { q: 'RTGS vs deferred net settlement vs instant schemes?', a: '<ul><li><b>RTGS</b>: payment by payment, in real time, final, in central bank money. Fedwire, T2, CHAPS, SIC. Needs the most liquidity; used for high-value and interbank payments.</li><li><b>Deferred net</b>: batches cleared and netted, net positions settled in cycles. ACH in the US, SEPA Credit Transfer through clearing houses. Cheap, liquidity-efficient, hours to a day.</li><li><b>Instant</b>: 24/7, seconds, irrevocable, per payment: SEPA Instant, FedNow, the RTP network, UK Faster Payments, UPI in India. Customer-facing finality is immediate; interbank settlement is either real-time on prefunded balances or deferred with safeguards, depending on the scheme.</li></ul><p>Rules at the end of 2026: euro-area banks must receive instant euro payments since 9 January 2025 and send them, with a payee-name check, since 9 October 2025. EU banks outside the euro area follow in 2027 (receive 9 January, send 9 July). FedNow and RTP both allow up to 10 million USD per payment; a bank may set less.</p>', fu: 'Why do instant schemes need prefunding or collateral?', lvl: 'core' },
    { q: 'What is correspondent banking and why are cross-border payments slow and costly?', a: '<p>A bank that cannot settle in a currency itself keeps a <b>nostro</b> account with a bank that can. A cross-border payment is a chain of book entries across such accounts, sometimes through two or three intermediaries. It is slow and costly because of different time zones and cut-offs, each bank’s own sanctions and AML checks, data lost or reformatted between hops, fees and FX margins at each step, and liquidity tied up in prefunded nostros around the world.</p>', lvl: 'core' },
    { q: 'What does SWIFT actually do?', a: '<p>It is a member-owned cooperative that runs a secure messaging network, defines message standards, and assigns BICs. Banks exchange instructions and statements over it. It does not hold accounts or settle. Services on top include gpi (tracking each payment by UETR, with status updates from every bank in the chain).</p>', lvl: 'core' },
    { q: 'MT vs ISO 20022 (MX): what changed and why does it matter to engineers?', a: '<p>MT messages are compact tagged text with fixed-length, mostly free-text fields (MT103 customer transfer, MT202 bank transfer, MT940 statement). ISO 20022 messages are XML built from a shared data dictionary: structured names and addresses, legal entity identifiers, purpose codes, long structured remittance data. For cross-border payment instructions on SWIFT the coexistence period ended in November 2025, so pacs.008/pacs.009 are the standard. For engineers: richer data for screening and reconciliation, much larger messages, schema validation and usage guidelines (CBPR+), and truncation risk wherever a legacy system still stores MT-sized fields. The state of the address deadline is on <a href="bank-tech-landscape.html">Bank technology now</a>.</p>', fu: 'Name the equivalents: MT103, MT202, MT940. (pacs.008, pacs.009, camt.053.)', lvl: 'core' },
    { q: 'Walk me through a cross-border USD payment end to end.', a: '<p>Customer sends a pain.001. The debtor bank validates, screens, debits the customer, and creates a pacs.008 with a UETR. It sends it to its USD correspondent, which debits the debtor bank’s account (the debtor bank’s nostro), screens again, and pays the beneficiary bank’s correspondent over Fedwire or CHIPS. That bank credits the beneficiary bank’s account and forwards the pacs.008. The beneficiary bank screens, credits the customer, sends a camt.054, and confirms the credit to the tracker. Next morning both banks reconcile their nostro mirror against the camt.053 statement.</p>', lvl: 'core' },
    { q: 'How do you guarantee a payment is not processed twice?', a: '<p>Layered. (1) An idempotency key on the API and a unique constraint on business identifiers. (2) The transactional outbox pattern so “state changed” and “message sent” cannot diverge. (3) Consumers that deduplicate by message id in the same transaction as their effect. (4) Functional duplicate checks (same debtor, creditor, amount, date) that hold suspicious items for review. (5) Reconciliation of what was sent against what the rail and the nostro statement confirm.</p>', fu: 'Exactly-once delivery does not exist across systems. What do you build instead? (At-least-once delivery plus idempotent processing.)', lvl: 'deep' },
    { q: 'What is the state machine of an outgoing payment?', a: '<p>Typical states: RECEIVED → VALIDATED → SCREENING (→ HELD → RELEASED or REJECTED) → BOOKED (customer debited) → SENT → ACCEPTED by the scheme (pacs.002 ACCP/ACSC) or REJECTED (RJCT with a reason code) → SETTLED → optionally RETURNED (pacs.004) or RECALL_REQUESTED (camt.056). Every transition is an immutable event with a timestamp and actor. Rejections after booking trigger an automatic reversal entry.</p>', lvl: 'deep' },
    { q: 'Reject, return, recall: what is the difference?', a: '<p>A <b>reject</b> happens before settlement: the payment never completed (bad format, closed account detected early). A <b>return</b> happens after settlement: the beneficiary bank sends the money back as a new payment (pacs.004) with a reason code. A <b>recall</b> or cancellation request (camt.056) is the payer’s bank asking for the money back, for example for a duplicate or fraud; the beneficiary bank answers with a return or a refusal.</p>', lvl: 'core' },
    { q: 'What are IBAN and BIC, and what do they not tell you?', a: '<p>An <b>IBAN</b> identifies an account: country code, two check digits (mod 97), then the domestic bank and account number, up to 34 characters. A <b>BIC</b> identifies a bank: 4-character institution code, 2-letter country, 2-character location, optional 3-character branch. A valid IBAN does not prove the account exists, is open, or belongs to the named payee. That gap is why confirmation-of-payee services exist.</p>', lvl: 'core' },
    { q: 'Where does sanctions and fraud screening sit in the flow?', a: '<p>Outgoing: after validation and before the payment is released to the rail, and for many banks before the customer is debited. Incoming: before crediting the customer. Intermediaries screen payments passing through. Screening reads parties, banks, countries and free text; a hit creates an alert and holds the payment. Instant rails force this to be inline and within milliseconds. Details: <a href="sanc-screening.html">The screening pipeline</a>.</p>', lvl: 'core' },
    { q: 'How does a bank manage intraday liquidity for payments?', a: '<p>Each outgoing RTGS payment needs funds in the central bank account at that moment. Treasury forecasts inflows and outflows per currency, sequences and prioritises payments in a queue, uses collateralised intraday credit from the central bank, and relies on liquidity-saving features that offset queued payments against each other. Engineers build real-time position keeping from payment events and throttles that hold low-priority payments when the position is tight.</p>', lvl: 'deep' },
    { q: 'What is a payment hub, and what changes when payments run 24x7?', a: '<p>A <b>payment hub</b> is one orchestration layer for all payment types. It owns the canonical payment, its state, validation, screening calls, routing and duplicate checks. One <b>adapter per rail</b> handles the format, limits and cut-offs. The core only gets a posting request. The benefit: a new rail is a new adapter, not a new system.</p><p>Around the clock there is no nightly window. The ledger must accept postings while the day is closed, releases must work without downtime, fraud and screening need cover at 3 a.m. on Sunday, and settlement accounts must be <b>prefunded for the weekend</b> when the central bank system is closed. Where a core still stops at night, a <b>stand-in</b> service approves against a balance copy and posts later. See the <a href="bank-functional-map.html">functional map</a>, <a href="bank-core-modernisation.html">modernising the core</a> and <a href="bank-tech-landscape.html">bank technology now</a>.</p>', fu: 'What does stand-in risk? Approving against a stale balance. So set a lower limit and reconcile when the core returns.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Date-sensitive points were checked by web search in December 2026. I read search extracts, not the full documents, so open the source before relying on a detail. <ul><li><a href="https://www.swift.com/insights/news/swift-accepts-community-request-extend-structured-address-migration-iso-20022-payment-messages" target="_blank" rel="noopener">Swift on the postponed address change</a> and <a href="https://frbservices.org/news/communications/082726-fedwire-november-release-rescheduled" target="_blank" rel="noopener">the Federal Reserve on the rescheduled Fedwire release</a></li><li><a href="https://www.swift.com/insights/news/swift-accepts-community-request-extend-structured-address-migration-iso-20022-payment-messages" target="_blank" rel="noopener">Swift on the postponed structured-address change</a> (August 2026) and its <a href="https://www.swift.com/sites/default/files/files/cbpr-phase2_roadmap_detailed_0.pdf" target="_blank" rel="noopener">December 2026 roadmap</a> for the 20 November 2027 step. The date 12 June 2027 that some articles give belongs to other, non-payment messages</li><li><a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB on the Instant Payments Regulation</a>: dates for receiving, sending and payee verification</li><li><a href="https://www.frbservices.org/news/fed360/issues/fednow-service-10-million-transaction-limit/" target="_blank" rel="noopener">Federal Reserve Financial Services on the FedNow limit</a></li><li><a href="https://www.federalregister.gov/documents/2025/11/17/2025-19942/federal-reserve-action-to-expand-fedwirer-funds-service-and-national-settlement-service-operating" target="_blank" rel="noopener">Federal Register on longer Fedwire hours</a> (November 2025)</li><li><a href="https://www.six-group.com/en/newsroom/media-releases/2024/20240821-instant-payment-six-snb.html" target="_blank" rel="noopener">SIX and SNB on instant payments in Switzerland</a>: large banks reachable since August 2024, all banks active in retail payments due by the end of 2026</li></ul> The payment flows, message names and settlement models are standard industry knowledge. Fees and volumes in the examples are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Payment state machine (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

record Money(BigDecimal amount, String currency) {}

sealed interface PaymentState {
    record Received(Instant at) implements PaymentState {}
    record Held(Instant at, String alertId) implements PaymentState {}          // screening hit
    record Booked(Instant at, long journalEntryId) implements PaymentState {}   // customer debited
    record Sent(Instant at, String rail) implements PaymentState {}
    record Settled(Instant at) implements PaymentState {}
    record Rejected(Instant at, String reasonCode, Long reversalEntryId) implements PaymentState {}
    record Returned(Instant at, String reasonCode) implements PaymentState {}
}

record Payment(UUID uetr, String endToEndId, String debtorIban, String creditorIban,
               String creditorBic, Money instructed, PaymentState state) {

    Payment on(PaymentState next) {
        boolean ok = switch (state) {
            case PaymentState.Received r -> next instanceof PaymentState.Held
                                         || next instanceof PaymentState.Booked
                                         || next instanceof PaymentState.Rejected;
            case PaymentState.Held h     -> next instanceof PaymentState.Booked      // released
                                         || next instanceof PaymentState.Rejected;
            case PaymentState.Booked b   -> next instanceof PaymentState.Sent;
            case PaymentState.Sent s     -> next instanceof PaymentState.Settled
                                         || next instanceof PaymentState.Rejected;   // needs reversal
            case PaymentState.Settled s  -> next instanceof PaymentState.Returned;
            case PaymentState.Rejected r -> false;
            case PaymentState.Returned r -> false;
        };
        if (!ok) throw new IllegalStateException(state + " -> " + next);
        return new Payment(uetr, endToEndId, debtorIban, creditorIban, creditorBic, instructed, next);
    }
}`, note: 'A sealed interface makes the compiler check that every state is handled. Persist each transition as an event row; the current state is a projection.' },
    { title: 'Payments, events and outbox (Postgres)', lang: 'sql', code: `CREATE TABLE payment (
  id             uuid PRIMARY KEY,
  uetr           uuid          NOT NULL UNIQUE,        -- end-to-end, never regenerated on retry
  idempotency_key text         NOT NULL UNIQUE,        -- from the client request
  end_to_end_id  text          NOT NULL,
  debtor_account text          NOT NULL,
  creditor_account text        NOT NULL,
  creditor_bic   text,
  amount         numeric(18,2) NOT NULL CHECK (amount > 0),
  currency       char(3)       NOT NULL,
  charge_bearer  text          NOT NULL CHECK (charge_bearer IN ('SHAR','DEBT','CRED')),
  value_date     date          NOT NULL,
  rail           text,
  status         text          NOT NULL
);

CREATE TABLE payment_event (                           -- append-only audit trail
  id          bigserial PRIMARY KEY,
  payment_id  uuid        NOT NULL REFERENCES payment(id),
  status      text        NOT NULL,
  reason_code text,
  actor       text        NOT NULL,
  at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE outbox (                                  -- written in the same tx as the status change
  id          bigserial PRIMARY KEY,
  payment_id  uuid        NOT NULL,
  msg_type    text        NOT NULL,                    -- 'pacs.008', 'pacs.004', ...
  payload     xml         NOT NULL,
  sent_at     timestamptz
);

-- Payments sent but not confirmed settled after 2 hours: chase them
SELECT p.uetr, p.rail, p.amount, p.currency, max(e.at) AS sent_at
FROM   payment p JOIN payment_event e ON e.payment_id = p.id AND e.status = 'SENT'
WHERE  p.status = 'SENT'
GROUP  BY p.uetr, p.rail, p.amount, p.currency
HAVING max(e.at) < now() - interval '2 hours';` },
    { title: 'pacs.008 skeleton (what travels)', lang: 'text', code: `<FIToFICstmrCdtTrf>
  <GrpHdr><MsgId>BANKA-20261222-000123</MsgId><CreDtTm>2026-12-22T09:14:07Z</CreDtTm>
          <NbOfTxs>1</NbOfTxs><SttlmInf><SttlmMtd>INDA</SttlmMtd></SttlmInf></GrpHdr>
  <CdtTrfTxInf>
    <PmtId><InstrId>BANKA-000123</InstrId>
           <EndToEndId>INV-2026-4471</EndToEndId>                       <!-- payer's reference -->
           <UETR>3f2a9c1e-7b64-4d0a-9c1f-2e5b8a6d4c10</UETR></PmtId>     <!-- same at every hop -->
    <IntrBkSttlmAmt Ccy="USD">1000.00</IntrBkSttlmAmt>
    <IntrBkSttlmDt>2026-12-22</IntrBkSttlmDt>
    <ChrgBr>SHAR</ChrgBr>
    <Dbtr><Nm>Alice Example GmbH</Nm><PstlAdr><TwnNm>Berlin</TwnNm><Ctry>DE</Ctry></PstlAdr></Dbtr>
    <DbtrAcct><Id><IBAN>DE89370400440532013000</IBAN></Id></DbtrAcct>
    <DbtrAgt><FinInstnId><BICFI>BANKDEFFXXX</BICFI></FinInstnId></DbtrAgt>
    <CdtrAgt><FinInstnId><BICFI>BANKSGSGXXX</BICFI></FinInstnId></CdtrAgt>
    <Cdtr><Nm>Bob Trading Pte Ltd</Nm><PstlAdr><TwnNm>Singapore</TwnNm><Ctry>SG</Ctry></PstlAdr></Cdtr>
    <CdtrAcct><Id><Othr><Id>0123456789</Id></Othr></Id></CdtrAcct>
    <RmtInf><Ustrd>Invoice 4471</Ustrd></RmtInf>
  </CdtTrfTxInf>
</FIToFICstmrCdtTrf>`, note: 'Abridged and illustrative: the real message has a business application header, namespaces and more mandatory elements. The BICs and names are made up. <code>INDA</code> means settlement over an account the instructed agent holds for the instructing agent.' }
  ]
});
