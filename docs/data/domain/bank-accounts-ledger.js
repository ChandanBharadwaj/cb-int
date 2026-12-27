IA.register({
  track: 'domain',
  slug: 'bank-accounts-ledger',
  title: 'Accounts, ledgers & double entry',
  tagline: 'A bank account is not a number in a column. It is the <b>sum of immutable postings</b>, and every transaction is a set of postings whose <b>debits equal its credits</b>. Once you see that, balances, holds, interest, reconciliation and “never update, only reverse” all make sense.',
  tldr: {
    problem: 'Systems that store a balance and <code>UPDATE</code> it lose money silently: lost updates, double-applied retries, no audit trail, and no way to explain why the customer ledger disagrees with the general ledger.',
    model: 'A <b>transaction</b> (journal entry) contains two or more <b>postings</b>. Each posting debits or credits one account. Per transaction and currency, total debits = total credits. A balance is derived from postings. The <b>sub-ledger</b> holds every customer account; the <b>general ledger</b> (GL) holds the totals the financial statements are built from.',
    hook: 'From the bank’s view your deposit is a <b>liability</b>, so <b>credit = you have more</b>. Debit and credit are not “minus” and “plus”: they are the left and right side of an entry, and what they do depends on the account type.',
    facts: [
      { v: 'Σ Dr = Σ Cr', l: 'in every transaction and therefore in the whole ledger: the trial balance nets to zero' },
      { v: 'ACT/360', l: 'the usual money-market day count for USD and EUR; GBP money markets use ACT/365' },
      { v: 'nostro = ours', l: '“our account with you”; the same account seen from the bank that holds it is a vostro (“your account with us”)' }
    ]
  },
  intro: {
    what: 'The <a href="bank-core-platforms.html"><b>core banking system</b></a> is the bank’s system of record for customers, their products (current account, savings, loan) and the accounts behind them. It records each movement of money as balanced postings, calculates interest and fees, produces statements, and feeds the general ledger that the finance department reports from.',
    analogy: { icon: '📒', title: 'A notebook in ink', text: 'Think of a paper ledger written in ink. You never erase a line. If an entry was wrong you add a second entry that cancels it and a third with the right amount. The balance is whatever the lines add up to. Banking software keeps that discipline for the same reason: anyone must be able to see what happened and when.' },
    steps: [
      { t: 'Customer, product, account', d: 'A <b>customer</b> (a person or company, identified once) holds <b>products</b> (a “Private Account”, a mortgage). Each product is backed by one or more <b>accounts</b> with a currency and an identifier such as an IBAN. One customer, many accounts; one joint account, many customers.' },
      { t: 'Every movement is a balanced transaction', d: 'A transfer of 30 from Ann to Bob inside the bank is one transaction with two postings: <b>debit</b> Ann 30, <b>credit</b> Bob 30. Nothing is created or lost.' },
      { t: 'Account types decide the sign', d: 'Assets and expenses grow with debits. Liabilities, equity and income grow with credits. A customer deposit is a liability of the bank, so crediting it raises the customer’s balance.' },
      { t: 'Balances are derived', d: 'The <b>ledger (booked) balance</b> is the sum of posted entries. The <b>available balance</b> is the ledger balance minus holds (for example a card authorisation) plus any overdraft limit.' },
      { t: 'Two dates on every entry', d: '<b>Booking date</b>: when the bank recorded it. <b>Value date</b>: the date from which it counts for interest. A payment received Saturday may be booked Monday with value Monday, or back-valued.' },
      { t: 'End of day', d: 'A batch closes the business day: accrues interest, applies fees, runs standing orders, rolls the date, produces statements and posts the day’s totals to the general ledger. Then reconciliations compare the books with the outside world.' }
    ],
    widget: 'bank-accounts-ledger-intro',
    terms: [
      ['posting', 'One debit or credit line on one account. Immutable once booked.'],
      ['journal entry / transaction', 'A group of postings that balance: debits = credits.'],
      ['general ledger (GL)', 'The bank’s own chart of accounts, used for financial statements. Holds totals, not individual customers.'],
      ['sub-ledger', 'The detailed records behind a GL account, e.g. every customer current account behind “customer deposits”.'],
      ['hold / authorisation', 'An amount reserved against the available balance but not yet booked.'],
      ['value date', 'The date an entry starts or stops earning interest.'],
      ['nostro / vostro', 'Nostro: our account at another bank (our asset). Vostro: another bank’s account with us (our liability). In continental Europe this is often called “loro”.'],
      ['break', 'An item that does not match in a reconciliation.']
    ]
  },
  visual: {
    title: 'Post transactions, watch the T-accounts',
    caption: 'Press a transaction. Each one writes balanced postings: the left column of an account is debits, the right is credits. The trial balance at the bottom adds all debits and all credits; they stay equal whatever you do. “Reverse last” does not delete anything: it adds the mirror entry. “Post one-sided” shows what a missing posting does.'
  },
  gotchas: [
    { trap: 'Storing only a balance and updating it', code: `UPDATE account SET balance = balance - 30 WHERE id = 'ANN';
UPDATE account SET balance = balance + 30 WHERE id = 'BOB';`, lang: 'sql', why: 'There is no record of why the balance changed, a crash between the two statements destroys money, and a retry applies the transfer twice. You cannot rebuild the balance for a past date or prove it to an auditor.', fix: 'Insert postings in one database transaction and derive the balance (or keep a cached balance updated in the same transaction and verifiable against the postings).' },
    { trap: 'Debit means minus', why: 'Debit increases an <b>asset</b> (a loan, a nostro) and decreases a <b>liability</b> (a deposit). A “debit card” debits your deposit account: the bank owes you less. The same word on a loan account means you owe more.', fix: 'Store the side (<code>DR</code>/<code>CR</code>) and a positive amount, or a signed amount with one documented convention. Never mix both conventions in one schema.' },
    { trap: 'Updating or deleting a booked posting', why: 'Statements, interest, GL totals and regulatory reports were already produced from it. Changing history makes them all unexplainable.', fix: 'Post a <b>reversal</b> (same accounts, opposite sides, linked to the original) and then the correct entry. Use the original value date if interest must be corrected.' },
    { trap: 'Showing the ledger balance as spendable', why: 'Card authorisations, pending outgoing payments, legal blocks and uncleared cheques reduce what the customer may spend before anything is booked. Authorising against the ledger balance lets the same money be spent twice.', fix: 'Check <code>available = ledger − holds + limit</code> under a lock on the account row, and create the hold in the same transaction.' },
    { trap: 'Using double or float for money and rates', code: `System.out.println(0.1 + 0.2);                       // 0.30000000000000004
System.out.println(new BigDecimal("0.1").add(new BigDecimal("0.2")));  // 0.3`, lang: 'java', why: 'Binary floating point cannot represent most decimal fractions. Errors of a fraction of a cent multiply across millions of postings and make reconciliations fail.', fix: '<code>BigDecimal</code> in Java with an explicit <code>RoundingMode</code>, <code>numeric(18,2)</code> (or more decimals for accruals) in Postgres, and the currency stored next to every amount. Minor units differ: JPY has 0 decimals, BHD has 3.' },
    { trap: 'No idempotency key on posting requests', why: 'A client times out and retries. Without a unique key the transfer is booked twice. This is the most common real-money bug in payment and ledger services.', fix: 'Each request carries a unique business reference; a unique constraint on it makes the second insert fail and the service returns the first result.' },
    { trap: 'Rounding accrued interest every day', why: 'Rounding each day to cents and summing drifts from the true amount. 0.004 lost per day on a million accounts is real money and a guaranteed reconciliation break.', fix: 'Accrue with extra decimal places, round once when interest is capitalised or paid, and document the rounding rule in the product.' }
  ],
  scenarios: [
    { title: 'Customer spends the same money twice', symptom: 'An account with 100 shows two card payments of 80 on the same evening. The balance is −60 and the account has no overdraft.', cause: 'Authorisation checked the ledger balance. The first payment was authorised but not yet booked (card payments are booked when the merchant’s clearing file arrives, often a day or more later), so the second check still saw 100. The full card cycle is in <a href="bank-cards-open-banking.html">Cards &amp; open banking</a>.', fix: 'Place a hold at authorisation, check available balance, and release or convert the hold when the clearing entry arrives or the hold expires.', fixCode: `-- one transaction; the row lock serialises concurrent authorisations
SELECT -ledger_balance AS ledger, overdraft_limit FROM account WHERE id = $1 FOR UPDATE;   -- customer view: deposit is positive
SELECT coalesce(sum(amount), 0) FROM hold WHERE account_id = $1 AND status = 'ACTIVE';
-- if ledger - holds + limit >= amount:
INSERT INTO hold (account_id, amount, reference, expires_at, status)
VALUES ($1, $2, $3, now() + interval '7 days', 'ACTIVE');`, lang: 'sql' },
    { title: 'Nostro reconciliation break after a retry', symptom: 'The morning reconciliation of the USD nostro shows the correspondent’s statement 250,000 lower than the bank’s own record of that account. One outgoing payment appears twice on the statement.', cause: 'The payment gateway timed out, the service resent the instruction with a new reference, and the correspondent executed both. Internally only one posting existed.', fix: 'Immediate: request cancellation and return of the duplicate, book the second debit so the books reflect reality, and record the claim. Permanent: one stable end-to-end reference per payment (see <a href="bank-payments.html">Payments</a>), a unique constraint on it, and “unknown outcome” handled by a status enquiry, not a blind resend.' },
    { title: 'Sub-ledger and general ledger disagree', symptom: 'Finance reports that the GL account “customer deposits” is 12,430.55 higher than the sum of all customer accounts in core banking.', cause: 'A manual correction was posted directly to the GL control account without a matching customer posting. Or the end-of-day feed posted a file twice after a restart.', fix: 'Block manual postings to control accounts, make the GL feed idempotent (batch id with a unique constraint), and run a daily sub-ledger to GL reconciliation that must be zero before the day is closed.', fixCode: `SELECT g.gl_account, g.balance AS gl_balance, s.total AS subledger_total,
       g.balance - s.total AS difference
FROM   gl_balance g
JOIN  (SELECT gl_account, sum(ledger_balance) AS total
       FROM account GROUP BY gl_account) s USING (gl_account)
WHERE  g.balance <> s.total;`, lang: 'sql' },
    { title: 'Interest is a few cents off for thousands of customers', symptom: 'After a migration, capitalised interest differs from the old system by small amounts on accounts whose balances changed around weekends and month ends.', cause: 'Three differences: the new code used booking date instead of value date, ACT/365 instead of the product’s ACT/360, and rounded daily instead of at capitalisation.', fix: 'Accrue on value-dated balances, read the day-count convention from the product definition, keep accrual precision, round once. Run old and new in parallel and reconcile per account before cut-over.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three balanced transactions are posted. Signed convention: debit = positive, credit = negative. What do the balances and their sum print?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Posting(String account, BigDecimal amount) {}   // + debit, - credit

    public static void main(String[] a) {
        List<List<Posting>> journal = List.of(
            List.of(p("CASH", "100"), p("ANN", "-100")),        // Ann pays in cash
            List.of(p("ANN", "30"), p("BOB", "-30")),           // Ann pays Bob
            List.of(p("ANN", "2.50"), p("FEE_INCOME", "-2.50")) // account fee
        );
        Map<String, BigDecimal> bal = new TreeMap<>();
        for (List<Posting> tx : journal)
            for (Posting x : tx) bal.merge(x.account(), x.amount(), BigDecimal::add);
        BigDecimal sum = bal.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        System.out.println(bal + " sum=" + sum);
    }
    static Posting p(String acc, String amt) { return new Posting(acc, new BigDecimal(amt)); }
}`, options: ['{ANN=67.50, BOB=30, CASH=100, FEE_INCOME=2.50} sum=200.00', '{ANN=-67.50, BOB=-30, CASH=100, FEE_INCOME=-2.50} sum=0.00', '{ANN=-67.5, BOB=-30, CASH=100, FEE_INCOME=-2.5} sum=0', '{ANN=-132.50, BOB=-30, CASH=100, FEE_INCOME=-2.50} sum=-65.00'], answer: 1, run: true, expect: '{ANN=-67.50, BOB=-30, CASH=100, FEE_INCOME=-2.50} sum=0.00', explain: 'Ann’s account is a liability: credit 100, debit 30, debit 2.50 leaves a credit balance of <b>67.50</b> (shown negative in this convention). Cash is a debit-balance asset. All balances sum to <b>zero</b>: that is the trial balance. <code>BigDecimal</code> keeps the scale of the widest operand, hence <code>-67.50</code> and <code>0.00</code>.' },
    { kind: 'predict', q: 'Interest on 1,000,000 at 3.6% from 31 January 2025 to 1 March 2025 under three day-count conventions. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Main {
    public static void main(String[] a) {
        LocalDate from = LocalDate.of(2025, 1, 31), to = LocalDate.of(2025, 3, 1);
        BigDecimal principal = new BigDecimal("1000000"), rate = new BigDecimal("0.036");
        long actual = ChronoUnit.DAYS.between(from, to);
        int d1 = Math.min(from.getDayOfMonth(), 30);                       // 30/360 (bond basis)
        int d2 = (to.getDayOfMonth() == 31 && d1 == 30) ? 30 : to.getDayOfMonth();
        long d30 = 360L * (to.getYear() - from.getYear())
                 + 30L * (to.getMonthValue() - from.getMonthValue()) + (d2 - d1);
        System.out.println(actual + " " + d30);
        System.out.println(interest(principal, rate, actual, 360));
        System.out.println(interest(principal, rate, actual, 365));
        System.out.println(interest(principal, rate, d30, 360));
    }
    static BigDecimal interest(BigDecimal p, BigDecimal r, long days, int basis) {
        return p.multiply(r).multiply(BigDecimal.valueOf(days))
                .divide(BigDecimal.valueOf(basis), 2, RoundingMode.HALF_UP);
    }
}`, options: ['29 31\n2900.00\n2860.27\n3100.00', '29 30\n2900.00\n2860.27\n3000.00', '30 30\n3000.00\n2958.90\n3000.00', '29 31\n2860.27\n2900.00\n3100.00'], answer: 0, run: true, expect: '29 31\n2900.00\n2860.27\n3100.00', explain: 'Actual days: 29 (February 2025 has 28 days). 30/360 treats every month as 30 days: 31 Jan becomes the 30th, so 30 Jan to 1 Mar counts <b>31</b>. ACT/360: 1,000,000 × 3.6% × 29/360 = 2,900.00. ACT/365: 2,860.27. 30/360: 3,100.00. Same loan, same rate, three amounts, which is why the convention is part of the product definition.' },
    { kind: 'predict', q: 'Ledger balance 500, no overdraft. Three card authorisations arrive: 200, 250, 100. Then the first one is settled (booked) and its hold released. What is printed?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    static BigDecimal ledger = new BigDecimal("500");
    static Map<String, BigDecimal> holds = new LinkedHashMap<>();

    static BigDecimal available() {
        return ledger.subtract(holds.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add));
    }
    static String authorise(String ref, String amt) {
        BigDecimal x = new BigDecimal(amt);
        if (available().compareTo(x) < 0) return "DECLINED";
        holds.put(ref, x);
        return "OK";
    }
    public static void main(String[] a) {
        String r = authorise("A1", "200") + " " + authorise("A2", "250") + " " + authorise("A3", "100");
        System.out.println(r + " ledger=" + ledger + " available=" + available());
        ledger = ledger.subtract(holds.remove("A1"));      // clearing: book it, drop the hold
        System.out.println("ledger=" + ledger + " available=" + available());
    }
}`, options: ['OK OK OK ledger=500 available=-50\nledger=300 available=-50', 'OK OK DECLINED ledger=500 available=50\nledger=300 available=50', 'OK OK DECLINED ledger=50 available=50\nledger=50 available=50', 'OK OK DECLINED ledger=500 available=50\nledger=300 available=250'], answer: 1, run: true, expect: 'OK OK DECLINED ledger=500 available=50\nledger=300 available=50', explain: 'Holds reduce <b>available</b>, not <b>ledger</b>. After 200 and 250 only 50 is available, so 100 is declined. Settling the first authorisation moves 200 from “held” to “booked”: the ledger drops to 300, the hold disappears, and available stays 50.' },
    { kind: 'concept', q: 'The bank grants Bob a loan of 5,000 and pays it into his current account. Which entry is correct in the bank’s books?', options: ['Debit Bob current account 5,000; credit Loans 5,000', 'Debit Loans to customers 5,000; credit Bob current account 5,000', 'Credit Loans 5,000; credit Bob current account 5,000', 'Debit Cash 5,000; credit Equity 5,000'], answer: 1, explain: 'A loan is an asset: it increases with a debit. Bob’s current account is a liability: it increases with a credit. Both sides of the balance sheet grow by 5,000.' },
    { kind: 'concept', q: 'Your bank in Zurich holds a USD account at a bank in New York. What is it called in your books, and what is it?', options: ['A vostro account, a liability', 'A nostro account, an asset', 'A suspense account, neither', 'A nostro account, a liability'], answer: 1, explain: 'Nostro = “ours, with you”. It is money the New York bank owes yours, so it is an asset. The New York bank calls the same account a vostro and records it as a liability.' },
    { kind: 'concept', q: 'A posting of 100 was booked to the wrong customer yesterday. What is the correct fix?', options: ['UPDATE the posting’s account id', 'DELETE it and insert a new one', 'Post a reversal linked to the original, then post the correct entry', 'Adjust both balances directly'], answer: 2, explain: 'History is immutable. A reversal plus a correct entry leaves a complete audit trail and keeps already-produced statements and GL totals explainable.' },
    { kind: 'concept', q: 'What is a suspense account used for?', options: ['Storing dormant customers’ money', 'Temporarily holding entries whose final account is not yet known, so the books still balance', 'Hiding losses', 'Calculating interest'], answer: 1, explain: 'An incoming payment with an unknown beneficiary is credited to suspense until it is investigated. Suspense balances must be aged, owned and cleared; an old, growing suspense balance is a classic audit finding.' },
    { kind: 'concept', q: 'Why does a ledger service need both a database transaction and an idempotency key?', options: ['They are the same thing', 'The transaction makes one attempt atomic; the key makes repeated attempts have the effect of one', 'The key replaces the transaction', 'Only for performance'], answer: 1, explain: 'Atomicity stops half-written entries. Idempotency stops a retried request (timeout, redelivered message) from booking the same business event twice.' }
  ],
  interview: [
    { q: 'Explain double-entry bookkeeping to a developer.', a: '<p>Every business event is recorded as a transaction with at least two postings. Each posting is a debit or a credit on one account, and in each transaction total debits equal total credits. So money never appears or disappears: it moves between accounts. The invariant “all postings sum to zero” is a built-in checksum for the whole system. Account type decides the effect: debits increase assets and expenses; credits increase liabilities, equity and income.</p>', lvl: 'core' },
    { q: 'Why does “credit” increase my bank balance?', a: '<p>The statement is written from the bank’s point of view. Your deposit is money the bank owes you: a liability. Liabilities increase with credits. When you pay by debit card the bank debits your account: it owes you less.</p>', lvl: 'core' },
    { q: 'How would you model accounts and postings in Postgres?', a: '<p>Tables <code>account</code> (id, customer, product, currency, type, status), <code>journal_entry</code> (id, business reference with a unique constraint, booking date, value date, description) and <code>posting</code> (entry id, account id, side, positive amount, currency). Postings are insert-only. A deferred constraint trigger, or the service in the same transaction, checks debits = credits per entry and currency. Balances are derived or cached in a balance row updated in the same transaction under a row lock. See the code tabs.</p>', fu: 'How do you keep the cached balance correct under concurrency?', lvl: 'core' },
    { q: 'Ledger balance vs available balance?', a: '<p><b>Ledger (booked) balance</b>: the sum of posted entries. <b>Available balance</b>: ledger balance minus active holds (card authorisations, pending payments, blocks) plus an agreed overdraft limit. Spending decisions use available; interest and statements use ledger balances by value date.</p>', lvl: 'core' },
    { q: 'Booking date vs value date?', a: '<p>Booking date is when the bank recorded the entry. Value date is when the money counts for interest. They differ for weekend and after-cut-off payments, card settlements, and corrections (a reversal is booked today but back-valued to the original date so interest is recomputed). Systems therefore need balances “by booking date” and “by value date”.</p>', lvl: 'core' },
    { q: 'What is the difference between the general ledger and a sub-ledger?', a: '<p>The sub-ledger (core banking, loan system, securities system) holds each customer account and every posting. The GL holds the bank’s chart of accounts, such as “customer deposits CHF”, with summarised postings per day and product. The GL account that represents a sub-ledger is a <b>control account</b>; its balance must equal the sum of the sub-ledger. Proving that daily is a key reconciliation.</p>', lvl: 'core' },
    { q: 'How is interest calculated on an account?', a: '<p>Daily accrual on the value-dated end-of-day balance: <code>balance × rate × days / basis</code>. The <b>day-count convention</b> fixes days and basis: ACT/360 (actual days over 360, USD and EUR money markets), ACT/365 (GBP and some others), 30/360 (every month counts 30 days, common for bonds). Accruals are kept at high precision and posted as accrued interest; on the capitalisation date the total is rounded and credited or debited to the account.</p>', fu: 'For 1,000,000 at 5% over 31 days, how much more is ACT/360 than ACT/365? (4,305.56 vs 4,246.58: about 58.98.)', lvl: 'core' },
    { q: 'What are nostro and vostro accounts?', a: '<p>Banks hold accounts with each other to settle payments in currencies they have no central bank access to. A <b>nostro</b> is our account at another bank; in our books a mirror account records what we think it holds (an asset). A <b>vostro</b> is another bank’s account with us (a liability). Each day the correspondent’s statement (MT940/950 or camt.053) is matched against our mirror; differences are breaks to investigate.</p>', lvl: 'core' },
    { q: 'What is reconciliation and what is a break?', a: '<p>Reconciliation compares two independent records of the same thing: our nostro mirror vs the correspondent’s statement, sub-ledger vs GL, our positions vs the custodian’s. Items are matched on reference, amount, currency and date, with tolerances and many-to-one rules. Unmatched items are <b>breaks</b>: timing differences (will match tomorrow), missing or duplicate entries, wrong amounts. Breaks are aged, assigned and resolved by correcting postings, never by editing data.</p>', lvl: 'core' },
    { q: 'How do you make a posting API idempotent?', a: '<p>The caller sends a unique business reference (idempotency key). The service inserts the journal entry with a unique constraint on that key inside the same transaction as the postings. A duplicate hits the constraint; the service then loads and returns the original result. Also compare the payload: same key with different content is an error, not a replay. For message consumers, record processed message ids in the same transaction as the postings.</p>', fu: 'What if the first attempt is still in progress when the retry arrives?', lvl: 'deep' },
    { q: 'How do you prevent overdrawing under concurrent requests?', a: '<p>Serialise per account: <code>SELECT … FOR UPDATE</code> on the account or balance row, check available balance, insert postings and update the cached balance, commit. Always lock accounts in a fixed order (for example by id) to avoid deadlocks on transfers. Alternatives are an optimistic version column with retry, or a single-writer per account partition. A <code>CHECK (balance >= -limit)</code> constraint (customer view: money in the account is positive) is a useful last line of defence.</p>', lvl: 'deep' },
    { q: 'What happens in the end-of-day batch, and why do modern cores try to shrink it?', a: '<p>Typical steps: stop or redirect postings for the closing date, value-date processing, interest accrual, fees, standing orders, loan schedules, limit and overdraft checks, statements, GL feed, date roll, then reconciliations and reports. Long batches mean stale balances and no service at night. Newer designs post in real time 24/7, treat the “business date” as an attribute of the posting, and run accruals as incremental jobs, because instant payments do not stop at night. The usual switch is a <b>soft cut-off</b>: at the cut-off new postings get the next business date while the old one is closed in the background. See <a href="bank-core-platforms.html">inside core banking platforms</a>, and <a href="bank-core-modernisation.html">Modernising the core</a> for how a bank gets there.</p>', lvl: 'deep' },
    { q: 'How does a ledger tell other systems what it booked?', a: '<p>With <b>events</b>. The service writes the postings and an outbox row in <b>one transaction</b>; a relay or change data capture publishes the row, for example to Kafka, with the account id as key so that events of one account stay in order. Consumers build what they need: the balance shown in the app, the GL feed, fraud features, notifications.</p><p>Three rules. The event is published <b>after</b> the commit, never instead of it. Consumers are idempotent, because delivery is at least once. And a read model is a copy: <b>authorise a payment on the ledger</b>, not on the copy. A daily control compares both. This pattern is also the first step when a bank moves off an old core: see <a href="bank-core-modernisation.html">modernising the core</a>.</p>', fu: 'Is the event log the ledger? It can be (event sourcing), but then it needs the same guarantees: balanced entries, no loss, no edits, and a tested replay.', lvl: 'deep' }
  ],
  code: [
    { title: 'Ledger schema (Postgres)', lang: 'sql', code: `CREATE TABLE account (
  id            bigint PRIMARY KEY,
  customer_id   bigint      NOT NULL,
  product_code  text        NOT NULL,
  currency      char(3)     NOT NULL,
  acc_type      text        NOT NULL CHECK (acc_type IN ('ASSET','LIABILITY','EQUITY','INCOME','EXPENSE')),
  gl_account    text        NOT NULL,                 -- control account in the general ledger
  ledger_balance numeric(18,2) NOT NULL DEFAULT 0,   -- cached; debit +, credit -, so a deposit of 100 is -100
  overdraft_limit numeric(18,2) NOT NULL DEFAULT 0,
  status        text        NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE journal_entry (
  id            bigserial PRIMARY KEY,
  business_ref  text        NOT NULL UNIQUE,          -- idempotency key
  booking_date  date        NOT NULL,
  value_date    date        NOT NULL,
  reverses_id   bigint      REFERENCES journal_entry(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE posting (                                -- insert-only: no UPDATE, no DELETE
  id            bigserial PRIMARY KEY,
  entry_id      bigint      NOT NULL REFERENCES journal_entry(id),
  account_id    bigint      NOT NULL REFERENCES account(id),
  side          char(2)     NOT NULL CHECK (side IN ('DR','CR')),
  amount        numeric(18,2) NOT NULL CHECK (amount > 0),
  currency      char(3)     NOT NULL
);

-- Any unbalanced entry? Must return no rows.
SELECT entry_id, currency,
       sum(amount) FILTER (WHERE side = 'DR') AS debits,
       sum(amount) FILTER (WHERE side = 'CR') AS credits
FROM   posting
GROUP  BY entry_id, currency
HAVING sum(CASE side WHEN 'DR' THEN amount ELSE -amount END) <> 0;`, note: 'Revoke <code>UPDATE</code> and <code>DELETE</code> on <code>posting</code> from the application role so immutability is enforced by the database, not by convention. Mind the sign: with this convention a customer’s spendable amount is <code>-ledger_balance - holds + overdraft_limit</code>. The formulas elsewhere on this page use the customer’s view, where a deposit is positive.' },
    { title: 'Posting service: balanced, idempotent (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

enum Side { DR, CR }

record Posting(long accountId, Side side, BigDecimal amount, String currency) {
    Posting {
        if (amount.signum() <= 0) throw new IllegalArgumentException("amount must be positive");
    }
    BigDecimal signed() { return side == Side.DR ? amount : amount.negate(); }
}

record JournalEntry(String businessRef, LocalDate bookingDate, LocalDate valueDate, List<Posting> postings) {
    JournalEntry {
        postings = List.copyOf(postings);
        var byCcy = new java.util.HashMap<String, BigDecimal>();
        for (Posting p : postings) byCcy.merge(p.currency(), p.signed(), BigDecimal::add);
        if (postings.size() < 2 || byCcy.values().stream().anyMatch(v -> v.signum() != 0))
            throw new IllegalArgumentException("entry does not balance: " + byCcy);
    }
    JournalEntry reversal(String ref, LocalDate today) {        // never update: mirror it
        return new JournalEntry(ref, today, valueDate, postings.stream()
            .map(p -> new Posting(p.accountId(), p.side() == Side.DR ? Side.CR : Side.DR, p.amount(), p.currency()))
            .toList());
    }
}

// @Transactional
// long post(JournalEntry e) {
//   var existing = entries.findByBusinessRef(e.businessRef());      // replay of a retry
//   if (existing.isPresent()) return existing.get().id();
//   accounts.lockInIdOrder(e.postings());                           // SELECT ... FOR UPDATE, sorted ids
//   checkAvailable(e);                                              // ledger - holds + limit, customer view
//   long id = entries.insert(e);                                    // UNIQUE(business_ref) is the real guard
//   postingsRepo.insertAll(id, e.postings());
//   accounts.applyToCachedBalances(e.postings());
//   return id;
// }`, note: 'The pre-check on <code>business_ref</code> is an optimisation. Two concurrent retries can both pass it; the unique constraint decides, and the loser returns the winner’s entry.' },
    { title: 'Nostro reconciliation (SQL)', lang: 'sql', code: `-- our_entry: what we booked on the nostro mirror account
-- stmt_line: what the correspondent reports (MT940 / camt.053), same sign convention
SELECT coalesce(o.reference, s.reference) AS reference,
       o.amount AS ours, s.amount AS theirs,
       CASE WHEN o.reference IS NULL THEN 'ON_STATEMENT_NOT_IN_BOOKS'
            WHEN s.reference IS NULL THEN 'IN_BOOKS_NOT_ON_STATEMENT'
            WHEN o.amount <> s.amount THEN 'AMOUNT_DIFFERENCE'
       END AS break_type
FROM   our_entry o
FULL   JOIN stmt_line s
       ON  s.reference = o.reference AND s.currency = o.currency AND s.account = o.nostro
WHERE  coalesce(o.value_date, s.value_date) = date '2026-12-22'
AND   (o.reference IS NULL OR s.reference IS NULL OR o.amount <> s.amount)
ORDER  BY break_type, reference;`, note: 'Real matching adds tolerances, one-to-many matches (one statement line for a bulk of payments) and ageing of open items. The principle stays a full outer join of two independent records.' }
  ]
});
