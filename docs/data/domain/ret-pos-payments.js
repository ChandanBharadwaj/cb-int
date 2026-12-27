IA.register({
  track: 'domain',
  slug: 'ret-pos-payments',
  title: 'Point of sale & payments',
  tagline: 'A point-of-sale transaction is a small ledger: <b>lines</b> priced and taxed on one side, <b>tenders</b> that pay for them on the other, and the two must be equal. A card tender is not money yet: it is an <b>authorisation</b> that must be <b>captured</b>, cleared and <b>settled</b>, and reconciled against the bank the next day.',
  tldr: {
    problem: 'A card swipe looks instant, so people assume the store has been paid. Then they cannot explain a pending charge that disappears, a duplicate charge after a timeout, why a refund takes days, why tax differs by a cent, or why the bank deposit never equals yesterday’s sales.',
    model: 'The POS builds a <b>cart</b> of line items, applies prices and promotions, calculates tax, and collects one or more <b>tenders</b> until the balance is zero. A card payment passes through four parties: <b>acquirer</b> (the merchant’s bank or processor), <b>card network</b>, <b>issuer</b> (the cardholder’s bank). Authorisation reserves funds, capture claims them, clearing exchanges the records and settlement moves the money, less fees. Card data is kept out of the POS by encryption in the terminal and by tokens.',
    hook: 'For any payment problem ask: was it <b>authorised</b>, was it <b>captured</b>, has it <b>settled</b>, and does each system agree? A hold with no capture falls away by itself. A capture with no sale is a refund you owe.',
    facts: [
      { v: '5', l: 'US states with no statewide sales tax: Alaska, Delaware, Montana, New Hampshire, Oregon (Alaska still allows local sales taxes)' },
      { v: 'Oct 2015', l: 'US liability shift for in-store counterfeit card fraud: the party that did not support EMV chip bears the loss' },
      { v: '31 Mar 2025', l: 'date the future-dated requirements of PCI DSS v4.0 became mandatory; v3.2.1 was retired on 31 March 2024' }
    ]
  },
  intro: {
    what: 'The point of sale (POS) is the system at the counter that records what was sold, to whom, for how much, with which tax, and how it was paid. Its output feeds everything else: inventory goes down, revenue and tax are posted, the customer gets a receipt, the seller earns commission. Payments are the part that touches outside parties: card networks, banks and lenders.',
    analogy: { icon: '🏨', title: 'A hotel check-in and check-out', text: 'At check-in the hotel does not charge your card. It asks the bank to <b>hold</b> an amount. At check-out it sends the real bill (capture) and the hold is replaced by a charge. If you never stay, the hold simply expires. A shop does the same in seconds: hold at the counter, capture in the evening batch, money in the bank a day or two later.' },
    steps: [
      { t: 'Build the cart', d: 'Each scan adds a <b>line item</b>: SKU, quantity, unit price and, for a phone, its serial number (IMEI). The POS asks the pricing and promotion engine for the price of each line.' },
      { t: 'Calculate tax', d: 'Tax depends on <b>where</b> the sale happens (state, county, city) and <b>what</b> is sold (taxable or exempt). The tax engine returns an amount per line and per jurisdiction.' },
      { t: 'Take tenders', d: 'The customer pays with one or more <b>tenders</b>: card, cash, gift card, trade-in credit, an instalment plan. The transaction can close only when tenders equal the total.' },
      { t: 'Authorise the card', d: 'The terminal encrypts the card data and sends an authorisation request through the acquirer and the card network to the issuer. The issuer answers approve, decline or approve for less.' },
      { t: 'Commit and print', d: 'On approval the POS commits the transaction, reduces inventory, writes the <b>electronic journal</b> and prints or emails the receipt. In a phone store the activation is triggered here.' },
      { t: 'Close the day', d: 'At end of day the tills are counted, approved card transactions are captured in a batch, and finance later reconciles POS totals against the processor’s settlement report and the bank deposit.' }
    ],
    widget: 'ret-pos-payments-intro',
    terms: [
      ['tender', 'A means of payment on a transaction: cash, card, gift card, trade-in credit, financing.'],
      ['acquirer', 'The bank or processor that connects the merchant to the card networks and pays the merchant.'],
      ['issuer', 'The bank that issued the card and decides whether to approve.'],
      ['authorisation', 'The issuer’s approval and a hold on the cardholder’s funds. No money has moved yet.'],
      ['capture', 'The merchant’s claim on an authorised amount, sent for clearing, usually in a daily batch.'],
      ['PAN', 'Primary account number: the card number. The data PCI DSS exists to protect.'],
      ['token', 'A substitute value that stands for a card number and is useless outside the system that issued it.'],
      ['chargeback', 'A forced reversal started by the cardholder’s bank after a dispute.']
    ]
  },
  visual: {
    title: 'A 100-dollar card payment, party by party',
    caption: 'Pick a scenario and step through it. The picture shows which party is talking to which; the panel below shows what the cardholder’s bank holds and what the store believes. Try <b>Timeout, then retry</b> with the idempotency key off and on: without it the customer ends up with two holds for one sale. The approved path continues into next-day clearing and settlement so you can see where the fees are taken.'
  },
  gotchas: [
    { trap: 'Treating “approved” as “paid”', why: 'An authorisation is a promise and a hold. If the transaction is never captured, the hold expires after some days and the store receives nothing. If it is captured twice, the customer is charged twice.', fix: 'Track each payment as a state machine: <code>AUTHORISED → CAPTURED → SETTLED</code>, with <code>VOIDED</code>, <code>REFUNDED</code> and <code>CHARGED_BACK</code> branches, and reconcile every state against the processor’s files.' },
    { trap: 'Retrying a timed-out payment with a new request', why: 'A timeout says nothing about the outcome. The issuer may have approved and placed a hold. A fresh request creates a second authorisation and the customer sees two pending charges.', fix: 'Send the same <b>idempotency key</b> (or the same transaction reference) on every retry so the processor returns the first result. If the outcome stays unknown, send a <b>reversal</b> for the original before starting again.' },
    { trap: 'Voiding and refunding as if they were the same', why: 'A <b>void</b> (reversal) cancels an authorisation before it is captured: the hold drops off and nothing appears on the statement. A <b>refund</b> is a new credit transaction after settlement: it takes days to reach the customer and still costs fees.', fix: 'Choose by state: not yet captured means void; captured means refund, linked to the original transaction and never larger than what was captured less earlier refunds.' },
    { trap: 'Letting card numbers touch your systems', why: 'Every system that stores, processes or transmits a card number is in scope of <b>PCI DSS</b>. The card security code (CVV/CVC), full magnetic-stripe data and PIN data must never be stored after authorisation, not even encrypted.', fix: 'Use terminals with <b>point-to-point encryption</b> so the POS only sees ciphertext, keep only <b>tokens</b> and the last four digits, and never log request bodies from payment devices.' },
    { trap: 'Calculating tax with floating point or in the wrong place', why: 'Rounding tax per line and rounding it on the invoice total can differ by a cent. Jurisdictions and tax engines state which method applies. A <code>double</code> adds its own errors on top.', fix: 'Use <code>BigDecimal</code> with an explicit scale and rounding mode, take the tax amount from one authority (the tax engine), store it per line and per jurisdiction, and never recompute it at refund time: reverse what was stored.' },
    { trap: 'Assuming tax follows the price the customer paid', why: 'In some US states a phone sold at a discount together with a service contract is taxed on its full, unbundled retail price. California is the well-known example. A customer paying 0 dollars for the phone can still owe tax on several hundred dollars.', fix: 'Carry both the selling price and the <b>tax basis</b> on the line and let the tax engine decide per jurisdiction. Rules vary by state and change, so keep them as data. Outside the US the tax is VAT or GST included in the shelf price: see <a href="cmp-retail.html">Retail: India &amp; global peers compared</a>.' },
    { trap: 'Selling offline without limits', why: 'When the link to the processor is down, a POS can store card transactions and forward them later. Some of those cards will be declined when forwarded, and the goods are gone.', fix: 'Set a floor limit per transaction and a total exposure per store in offline mode, exclude high-value serialised items and gift-card loads, and forward with the original identifiers so nothing is sent twice.' }
  ],
  scenarios: [
    { title: 'Customers charged twice on launch morning', symptom: 'On a busy launch day the processor responds slowly. Dozens of customers show two pending charges for one phone. The POS shows one sale each.', diagnose: 'Compare the POS payment log with the processor’s authorisation report by terminal, amount and time: two approvals a few seconds apart, only one linked to a POS transaction.', cause: 'The POS timed out after 20 seconds and the retry button built a new request with a new reference. The first request had been approved; its response arrived after the timeout and was dropped.', fix: 'Reverse the orphan authorisations at once (do not wait for them to expire). Then make the payment call idempotent: one key per tender attempt, reused on retry, and an automatic timeout reversal when no answer arrives. Add a daily job that lists approvals with no matching POS tender.', fixCode: `-- approvals at the processor that no POS tender claims
SELECT a.auth_id, a.terminal_id, a.amount, a.approved_at
FROM processor_auth a
LEFT JOIN pos_tender t ON t.auth_id = a.auth_id
WHERE a.approved_at >= now() - interval '1 day'
  AND t.auth_id IS NULL AND a.reversed_at IS NULL;`, lang: 'sql' },
    { title: 'The bank deposit never matches the sales report', symptom: 'Finance cannot tie the daily card deposit to POS card sales. Differences are small and different every day.', cause: 'Three things were mixed. The processor pays <b>net</b> of fees. The settlement batch closes at a different time from the store’s business day. Refunds and chargebacks are netted into the same deposit.', fix: 'Reconcile in three steps with their own keys: POS card tenders to processor transactions (by auth id), processor transactions to settlement batches, batches to bank deposits. Post fees and chargebacks as their own lines. Report unmatched items by age, not just a daily difference.' },
    { title: 'Refunds issued to the wrong tender', symptom: 'Loss prevention finds returns of items bought with gift cards being refunded in cash, and some returns refunded to a different credit card.', cause: 'The return screen allowed any tender, and receipts could be looked up without linking the return to the original transaction lines.', fix: 'Returns must reference the original transaction and line. Refund to the original tenders, capped at the amount each tender paid less earlier refunds. Exceptions (no receipt) go to store credit with manager approval and an ID check, and are reported per employee.' },
    { title: 'Card numbers found in application logs', symptom: 'A security scan finds full card numbers in the debug log of a store service that was never meant to handle card data.', cause: 'A manual-entry fallback screen sent the keyed card number through the POS application, and request logging was switched on while chasing another bug.', fix: 'Purge and rotate the logs, report as the incident process requires, and remove the path: key entry happens only on the encrypting terminal. Add masking in the logging library and a scanner in CI and on log pipelines that looks for number patterns that pass the Luhn check.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A cart has a phone, a case, two screen protectors and a gift card (not taxable). The rate is 8.875%. The program prints the tax when each line is rounded separately, the tax when the taxable total is rounded once, and the total due using the second method. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public class Main {
    record Line(String sku, String unitPrice, int qty, boolean taxable) {
        BigDecimal amount() { return new BigDecimal(unitPrice).multiply(BigDecimal.valueOf(qty)); }
    }
    public static void main(String[] a) {
        BigDecimal rate = new BigDecimal("0.08875");
        List<Line> cart = List.of(
            new Line("PHONE-128-BLK", "799.99", 1, true),
            new Line("CASE-CLEAR", "39.99", 1, true),
            new Line("SCREEN-GLASS", "24.99", 2, true),
            new Line("GIFTCARD-25", "25.00", 1, false));

        BigDecimal subtotal = BigDecimal.ZERO, taxable = BigDecimal.ZERO, perLine = BigDecimal.ZERO;
        for (Line l : cart) {
            subtotal = subtotal.add(l.amount());
            if (!l.taxable()) continue;
            taxable = taxable.add(l.amount());
            perLine = perLine.add(l.amount().multiply(rate).setScale(2, RoundingMode.HALF_UP));
        }
        BigDecimal onTotal = taxable.multiply(rate).setScale(2, RoundingMode.HALF_UP);
        System.out.println(perLine + " " + onTotal + " " + subtotal.add(onTotal));
    }
}`, options: ['78.98 78.98 993.94', '78.99 78.98 993.94', '81.20 81.20 996.16', '78.99 78.99 993.95'], answer: 1, run: true, expect: '78.99 78.98 993.94', explain: 'Per line: 71.00 + 3.55 + 4.44 = <b>78.99</b>. On the taxable total of 889.96: 78.98395 rounds to <b>78.98</b>. One cent apart, and both are “correct” under different rules. The gift card adds 25.00 to the subtotal but no tax, so the total is 914.96 + 78.98 = <b>993.94</b>. This is why the tax amount must come from one place and be stored.' },
    { kind: 'predict', q: 'The customer pays 993.94 with a trade-in credit, a gift card with a balance of 60.00, a credit card that the issuer approves only partially, and cash. The program prints the gift card amount used, the card amount approved, what is still due before cash, and the change. What does it print?', code: `import java.math.BigDecimal;

public class Main {
    static BigDecimal due = new BigDecimal("993.94");

    /** Applies min(requested, limit, due) and returns the amount applied. */
    static BigDecimal apply(String requested, String limit) {
        BigDecimal amt = new BigDecimal(requested).min(new BigDecimal(limit)).min(due);
        due = due.subtract(amt);
        return amt;
    }
    public static void main(String[] a) {
        apply("200.00", "200.00");                         // trade-in credit
        BigDecimal gift = apply("100.00", "60.00");        // card balance is only 60
        BigDecimal card = apply(due.toPlainString(), "500.00"); // issuer approves 500 of the request
        BigDecimal beforeCash = due;
        BigDecimal cashGiven = new BigDecimal("240.00");
        BigDecimal change = cashGiven.subtract(due);
        System.out.println(gift + " " + card + " " + beforeCash + " " + change);
    }
}`, options: ['100.00 500.00 193.94 46.06', '60.00 733.94 0.00 240.00', '60.00 500.00 233.94 6.06', '60.00 500.00 293.94 -53.94'], answer: 2, run: true, expect: '60.00 500.00 233.94 6.06', explain: '993.94 − 200.00 = 793.94. The gift card can give only its balance, <b>60.00</b>, leaving 733.94. The card is asked for 733.94 and the issuer returns a <b>partial approval</b> of 500.00, leaving <b>233.94</b>. Cash of 240.00 closes the sale with <b>6.06</b> change. A POS that ignores the approved amount in the response would close the sale 233.94 short.' },
    { kind: 'predict', q: 'That sale was paid with four tenders in this order: trade-in 200.00, gift card 60.00, card 500.00, cash 233.94. The customer returns goods worth 300.00. This store refunds to the original tenders in reverse order of payment, never more than each tender paid. What does the program print?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Tender(String type, BigDecimal paid) {}

    public static void main(String[] a) {
        List<Tender> paid = List.of(
            new Tender("TRADE_IN", new BigDecimal("200.00")),
            new Tender("GIFT_CARD", new BigDecimal("60.00")),
            new Tender("CARD", new BigDecimal("500.00")),
            new Tender("CASH", new BigDecimal("233.94")));
        BigDecimal toRefund = new BigDecimal("300.00");

        Map<String, BigDecimal> refund = new LinkedHashMap<>();
        for (int i = paid.size() - 1; i >= 0 && toRefund.signum() > 0; i--) {
            BigDecimal part = paid.get(i).paid().min(toRefund);
            refund.put(paid.get(i).type(), part);
            toRefund = toRefund.subtract(part);
        }
        System.out.println(refund);
    }
}`, options: ['{CASH=300.00}', '{CASH=233.94, CARD=66.06}', '{TRADE_IN=200.00, GIFT_CARD=60.00, CARD=40.00}', '{CARD=300.00}'], answer: 1, run: true, expect: '{CASH=233.94, CARD=66.06}', explain: 'Cash paid only 233.94, so cash can return at most that. The remaining 66.06 goes back to the card as a refund linked to the original capture. Nothing is paid out against the gift card or trade-in. The order of refund is a policy choice that differs between retailers; the cap per original tender is the control that stops “gift card in, cash out”.' },
    { kind: 'predict', q: 'A payment service is called twice for the same 799.99 sale because the first call timed out. The first half of the program sends no idempotency key, the second half sends the same key both times. What does it print?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    static Map<String, String> byKey = new HashMap<>();
    static int auths = 0;
    static BigDecimal held = BigDecimal.ZERO;

    static String authorise(String idempotencyKey, BigDecimal amount) {
        if (idempotencyKey != null && byKey.containsKey(idempotencyKey)) return byKey.get(idempotencyKey);
        String authId = "AUTH-" + (++auths);
        held = held.add(amount);
        if (idempotencyKey != null) byKey.put(idempotencyKey, authId);
        return authId;
    }
    public static void main(String[] a) {
        BigDecimal amt = new BigDecimal("799.99");
        authorise(null, amt);                 // response lost
        authorise(null, amt);                 // cashier retries
        String first = auths + " " + held;

        auths = 0; held = BigDecimal.ZERO;
        authorise("txn-8841-tender-1", amt);  // response lost
        String retry = authorise("txn-8841-tender-1", amt);
        System.out.println(first + " " + auths + " " + held + " " + retry);
    }
}`, options: ['1 799.99 1 799.99 AUTH-1', '2 1599.98 2 1599.98 AUTH-2', '2 1599.98 1 799.99 AUTH-1', '2 1599.98 1 799.99 AUTH-2'], answer: 2, run: true, expect: '2 1599.98 1 799.99 AUTH-1', explain: 'Without a key each call is a new authorisation: two holds, 1,599.98 blocked on the customer’s card. With the key, the second call finds the stored result and returns the <b>same</b> AUTH-1: one hold. In production the map is a unique constraint on the key in the payment service’s database, written in the same transaction as the attempt.' },
    { kind: 'concept', q: 'A customer changes their mind two minutes after paying by card, before the day’s batch is closed. What should the POS send?', options: ['A refund', 'A void (reversal) of the authorisation', 'A chargeback', 'Nothing; the hold expires by itself'], answer: 1, explain: 'Before capture, a void cancels the authorisation: the hold is released and nothing appears on the statement. A refund is for captured transactions and takes days. Leaving the hold to expire keeps the customer’s money blocked for days. A chargeback is raised by the cardholder’s bank, not by the store.' },
    { kind: 'concept', q: 'Which of these may a merchant store after authorisation under PCI DSS?', options: ['The card security code (CVV), if encrypted', 'The full magnetic stripe data', 'A token and the last four digits of the card number', 'The PIN block'], answer: 2, explain: 'Sensitive authentication data (security code, full track data, PIN and PIN block) must never be stored after authorisation, encrypted or not. A token that maps to the card inside the processor’s vault, plus the last four digits for the receipt, keeps the merchant’s systems out of most of the PCI scope.' },
    { kind: 'concept', q: 'On a 100.00 card sale, the issuer’s interchange is 1.80, card network fees are 0.14 and the acquirer’s markup is 0.25. How much reaches the merchant and who gets the largest share of the fee?', options: ['100.00; nobody, fees are paid by the cardholder', '97.81; the issuer', '97.81; the acquirer', '98.20; the card network'], answer: 1, explain: '100.00 − 1.80 − 0.14 − 0.25 = <b>97.81</b>. Interchange, set by the network and paid to the <b>issuer</b>, is the largest part; it funds rewards and credit risk. The numbers are illustrative: real rates depend on card type, how the card was read and the merchant’s contract.' },
    { kind: 'concept', q: 'A stolen card number is used on the web store. The merchant did not use 3-D Secure. The cardholder disputes the charge. Who normally bears the loss?', options: ['The issuer, always', 'The merchant', 'The card network', 'The cardholder'], answer: 1, explain: 'In card-not-present transactions the merchant generally carries fraud losses, received as a chargeback. Authenticating the cardholder with 3-D Secure usually shifts that liability to the issuer. In a store, reading the chip (EMV) plays the same role against counterfeit cards.' }
  ],
  interview: [
    { q: 'Walk me through a POS transaction from the first scan to the receipt.', a: '<p>The associate opens a transaction (store, register, business date, employee, and the <a href="ret-customer-loyalty.html">customer</a> if known). Each scan adds a <b>line</b>: SKU, quantity, unit price and a serial number for serialised items. The POS calls the price and promotion service, then the tax service with the store’s jurisdiction and each item’s tax category. The total is shown.</p><p>The customer pays with one or more <b>tenders</b>. For a card the terminal reads the chip, encrypts the data and requests authorisation; the POS only gets back approved amount, auth code and a token. When tenders equal the total, the POS <b>commits</b>: writes the transaction and the electronic journal, decrements inventory, emits a sale event for finance, commissions and CRM, and prints or emails the receipt. Until commit, the transaction can be suspended and resumed or voided.</p>', lvl: 'core' },
    { q: 'Who are the parties in a card payment and what happens in authorisation, clearing and settlement?', a: '<ul><li><b>Cardholder</b> and <b>issuer</b> (their bank).</li><li><b>Merchant</b> and <b>acquirer</b> (its bank or processor).</li><li><b>Card network</b> between them: routes messages, sets the rules, nets the money.</li></ul><p><b>Authorisation</b>: merchant → acquirer → network → issuer. The issuer checks the card, funds and fraud rules and answers with a code; funds are held. <b>Capture</b>: the merchant confirms which authorisations to charge, typically in an end-of-day batch. <b>Clearing</b>: the acquirer sends the captured records through the network to issuers, who post them to cardholder accounts. <b>Settlement</b>: issuers pay, the network nets, the acquirer pays the merchant, usually one to two business days later, less fees. See <a href="bank-payments.html">Payments, clearing &amp; settlement</a> for the same three ideas between banks.</p>', lvl: 'core' },
    { q: 'How do you prevent a double charge when a payment call times out?', a: '<p>Three layers. <b>Idempotency key</b>: one key per tender attempt, generated before the first call and reused on every retry; the payment service stores key → result under a unique constraint and returns the stored result on a repeat. <b>Timeout reversal</b>: if no answer comes, send a reversal that references the original request, so a late approval is undone. <b>Reconciliation</b>: a job compares processor approvals with POS tenders and reverses orphans.</p><p>The state of an attempt must be persisted as <code>PENDING</code> before the network call, so a crash between call and response leaves evidence to resolve.</p>', fu: 'Where does the key come from on a POS? From data that survives a retry and a restart: transaction id plus tender sequence, not a fresh UUID generated inside the retry loop.', lvl: 'deep' },
    { q: 'Explain void versus refund versus chargeback.', a: '<ul><li><b>Void / reversal</b>: cancels an authorisation before capture. The hold disappears. No fees in most contracts.</li><li><b>Refund</b>: a new credit after capture, linked to the original. Reaches the customer in days. The original fees are usually not returned.</li><li><b>Chargeback</b>: the cardholder disputes with the issuer, which pulls the money back through the network. The merchant can answer with evidence (representment). It costs a fee and too many of them put the merchant in a monitoring programme.</li></ul>', lvl: 'core' },
    { q: 'What is PCI DSS and how do you reduce its scope?', a: '<p>The Payment Card Industry Data Security Standard is the card networks’ security standard for anyone who stores, processes or transmits cardholder data. The current major version is v4.0 (v4.0.1 is a limited revision of it).</p><p>Scope reduction means keeping card data away from your systems: <b>point-to-point encryption</b> (the terminal encrypts in tamper-resistant hardware and only the processor can decrypt), <b>tokenisation</b> (you store a token, the processor’s vault holds the PAN), hosted payment fields or redirects on the web, network segmentation for the devices that remain in scope, and never logging payment payloads. Never store the security code.</p>', fu: 'What is the difference between a gateway token and a network token? A gateway token is only valid with that processor. A network token is issued by the card network, is bound to a merchant or device, and can be kept current when the card is reissued.', lvl: 'core' },
    { q: 'How does US sales tax work and what makes it hard for a system?', a: '<p>There is no federal sales tax. States, counties, cities and special districts each set rates, so the rate depends on the exact <b>location</b>: the store for a counter sale, generally the delivery address for a shipped order. Items have <b>tax categories</b> (some are exempt or taxed differently), some customers are exempt, and since the 2018 <i>Wayfair</i> decision states can require remote sellers to collect.</p><p>Hard parts: thousands of jurisdictions, effective-dated rate changes, rounding rules, tax holidays, tax on the full price of a discounted bundled phone in some states, and returns that must reverse the exact tax originally charged. Telecom service adds its own taxes and regulatory fees on the bill. So tax is delegated to a tax engine and stored per line and jurisdiction.</p>', lvl: 'core' },
    { q: 'What changes between card-present and card-not-present payments?', a: '<p><b>Card present</b>: the chip produces a one-time cryptogram that the issuer verifies, so a cloned card fails. Contactless and phone wallets work the same way with a device token. Fraud liability for counterfeit cards sits with the party that did not support chip.</p><p><b>Card not present</b> (web, app, phone orders): only numbers are presented, so fraud is higher and the merchant is liable by default. Controls are address and security-code checks, fraud scoring, and <b>3-D Secure</b>, where the issuer authenticates the cardholder and usually takes the fraud liability. Interchange is typically higher too.</p>', lvl: 'core' },
    { q: 'How would you model tenders, including financing and trade-in?', a: '<p>A transaction has many <code>tender</code> rows, each with a type, an amount and type-specific references. A <b>sealed hierarchy</b> fits: <code>Cash</code>, <code>Card(token, authId)</code>, <code>GiftCard(cardRef)</code>, <code>TradeInCredit(quoteId, imei)</code>, <code>Instalment(agreementId, downPayment)</code>.</p><p>A device <b>instalment plan</b> behaves like a tender at the counter: it covers the financed amount, but it creates a loan-like agreement billed monthly, so it must pass a credit decision first and it is reversed differently on return. Trade-in credit depends on a later physical inspection, so it may be provisional. See <a href="tel-devices-credit-fraud.html">Devices, credit &amp; fraud</a>. Invariant: sum of tenders − change = total.</p>', lvl: 'deep' },
    { q: 'Describe end-of-day close and reconciliation.', a: '<p><b>In the store</b>: each till is counted (ideally a blind count), compared with the POS’s expected cash = opening float + cash sales − cash refunds − cash drops ± paid in/out. The difference is <b>over/short</b>. Cash above the float is deposited. Card batches are closed.</p><p><b>In finance</b>: a three-way match. POS totals by tender type against the processor’s transaction and settlement reports, then against bank deposits. Differences have named causes: timing (batch cut-off), fees, refunds, chargebacks, offline transactions forwarded late. Each unmatched item is an open case with an age, exactly like a nostro break in a bank.</p>', lvl: 'core' },
    { q: 'What is offline mode and what are its risks?', a: 'When the store loses its connection, the POS can keep selling: prices and promotions from a local copy, cards accepted in <b>store-and-forward</b> (stored encrypted, authorised later). Risks: forwarded cards are declined and the goods are gone; local prices or promotions are stale; gift-card balances and serial checks cannot be verified; duplicates if the forward is repeated. Controls: floor limits, exposure caps per store, excluded tenders and items, unique identifiers reused on forward, and a clear banner so staff know they are offline.', lvl: 'deep' },
    { q: 'How do returns work for a financed, activated phone?', a: '<p>Check the return window and condition, and <b>match the serial</b> (IMEI) to the one sold. Then unwind every effect of the sale: refund tax and down payment to the original tenders, cancel or adjust the instalment agreement, cancel promotions that depended on the device, charge a restocking fee if the policy says so, put the unit into a returned/inspect status rather than straight back on the shelf, and trigger the <b>commission clawback</b>. The line may stay active or be cancelled depending on the customer’s choice. Each step is a separate system, so the return is a small saga with its own status.</p>', fu: 'What frauds does the serial match stop? Returning an older or damaged unit in a new box, and returning a unit bought elsewhere or stolen.', lvl: 'deep' },
    { q: 'What goes in the electronic journal and why keep it?', a: 'The electronic journal is the append-only record of everything the register did: every line added or removed, price override with the approving manager, tender attempt and response code, void, suspend and resume, no-sale drawer opening, and the receipt text. It is evidence for disputes and chargebacks, the source for loss-prevention analytics (voids after tender, repeated overrides, refunds without customers) and the audit trail for tax. It never contains card numbers.', lvl: 'core' }
  ],
  code: [
    { title: 'Transaction, lines and tenders (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

sealed interface Tender permits Cash, Card, GiftCard, TradeInCredit, Instalment {
    BigDecimal amount();
}
record Cash(BigDecimal amount, BigDecimal changeGiven) implements Tender {}
record Card(BigDecimal amount, String token, String last4, String authId) implements Tender {}  // never the PAN
record GiftCard(BigDecimal amount, String cardRef) implements Tender {}
record TradeInCredit(BigDecimal amount, String quoteId, String imei) implements Tender {}
record Instalment(BigDecimal amount, String agreementId, int months) implements Tender {}

record TaxLine(String jurisdiction, BigDecimal rate, BigDecimal amount) {}

record SaleLine(int lineNo, String sku, int qty, String serial,        // serial = IMEI for a phone
                BigDecimal unitPrice, BigDecimal discount,
                BigDecimal taxBasis,                                   // may differ from the price paid
                List<TaxLine> taxes) {
    BigDecimal net() { return unitPrice.multiply(BigDecimal.valueOf(qty)).subtract(discount); }
    BigDecimal tax() { return taxes.stream().map(TaxLine::amount).reduce(BigDecimal.ZERO, BigDecimal::add); }
}

record PosTransaction(String txnId, String storeId, String registerId, java.time.LocalDate businessDate,
                      List<SaleLine> lines, List<Tender> tenders) {

    BigDecimal total() {
        return lines.stream().map(l -> l.net().add(l.tax())).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    BigDecimal tendered() {
        BigDecimal sum = BigDecimal.ZERO;
        for (Tender t : tenders) {
            sum = sum.add(switch (t) {
                case Cash c -> c.amount().subtract(c.changeGiven());
                case Card c -> c.amount();          // the approved amount, which may be partial
                case GiftCard g -> g.amount();
                case TradeInCredit ti -> ti.amount();
                case Instalment i -> i.amount();
            });
        }
        return sum;
    }
    /** The invariant checked before commit. */
    void assertBalanced() {
        if (total().compareTo(tendered()) != 0)
            throw new IllegalStateException("tenders " + tendered() + " != total " + total());
    }
}`, note: 'The sealed interface makes the compiler list every tender type wherever money is added up. Tax is stored per line and jurisdiction so a return can reverse exactly what was charged.' },
    { title: 'Payment attempts and idempotency (Postgres)', lang: 'sql', code: `CREATE TABLE payment_attempt (
  attempt_id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  txn_id           text   NOT NULL,
  tender_seq       int    NOT NULL,
  idempotency_key  text   NOT NULL UNIQUE,        -- txn_id || ':' || tender_seq, reused on retry
  requested        numeric(12,2) NOT NULL,
  approved         numeric(12,2),                 -- may be less than requested (partial approval)
  status           text NOT NULL CHECK (status IN
                     ('PENDING','AUTHORISED','DECLINED','VOIDED','CAPTURED','SETTLED','REFUNDED','CHARGED_BACK','UNKNOWN')),
  auth_id          text,
  card_token       text,                          -- token and last four only
  last4            char(4),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Step 1, before calling the processor: claim the key. A retry hits the conflict
-- and reads the stored row instead of sending a second authorisation.
INSERT INTO payment_attempt (txn_id, tender_seq, idempotency_key, requested, status)
VALUES ('S0412-R03-8841', 1, 'S0412-R03-8841:1', 799.99, 'PENDING')
ON CONFLICT (idempotency_key) DO NOTHING
RETURNING attempt_id;

-- Attempts whose outcome is unknown for more than two minutes: send a reversal
-- that references the original request, then mark them VOIDED.
SELECT attempt_id, idempotency_key, requested
FROM payment_attempt
WHERE status IN ('PENDING','UNKNOWN') AND created_at < now() - interval '2 minutes';`, note: 'The row is written before the network call. That is what turns “did it go through?” into a question the system can answer.' },
    { title: 'Three-way reconciliation (Postgres)', lang: 'sql', code: `-- 1) POS card tenders vs processor transactions, per store and business date
SELECT p.store_id, p.business_date,
       sum(p.amount)                      AS pos_card_total,
       sum(x.amount)                      AS processor_total,
       count(*) FILTER (WHERE x.auth_id IS NULL) AS in_pos_not_at_processor
FROM pos_tender p
LEFT JOIN processor_txn x ON x.auth_id = p.auth_id
WHERE p.tender_type = 'CARD' AND p.business_date = DATE '2026-12-18'
GROUP BY p.store_id, p.business_date;

-- 2) Settlement batch vs bank deposit: gross - fees - refunds - chargebacks = deposit
SELECT b.batch_id, b.gross, b.fees, b.refunds, b.chargebacks,
       b.gross - b.fees - b.refunds - b.chargebacks AS expected_deposit,
       d.amount                                     AS bank_deposit,
       d.amount - (b.gross - b.fees - b.refunds - b.chargebacks) AS break
FROM settlement_batch b
LEFT JOIN bank_deposit d ON d.reference = b.batch_id
WHERE b.settled_on = DATE '2026-12-19'
  AND (d.amount IS NULL OR d.amount <> b.gross - b.fees - b.refunds - b.chargebacks);`, note: 'Match on identifiers first, amounts second. A daily difference of zero can still hide two errors that cancel out.' }
  ]
});
