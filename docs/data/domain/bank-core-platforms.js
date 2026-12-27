IA.register({
  track: 'domain',
  slug: 'bank-core-platforms',
  title: 'Inside core banking platforms',
  tagline: 'A core banking system is four things in one box: a <b>contract store</b>, a <b>product engine</b>, a <b>ledger</b> and a <b>calendar</b>. Vendors differ in how you change a product, how the ledger scales, and what happens at midnight. Know those three answers and you can judge any core.',
  tldr: {
    problem: 'Core banking looks like a black box with a green screen or a glossy API. Teams choose one by feature lists, then discover that a new rate rule needs a release, that one busy clearing account limits the whole bank, or that no payment can be booked between 23:00 and 02:00.',
    model: '<b>Party</b> has an <b>arrangement</b> for a <b>product version</b>, backed by one or more <b>accounts</b>. Business events pass <b>limit and funds checks</b> and become balanced <b>postings</b>. Postings give <b>balances</b>. The <b>end-of-day</b> job turns balances and product rules into interest, fees and statements. Totals flow to the <b>general ledger</b>.',
    hook: 'Ask any core three questions. How do I change a product: parameter, rule or release? What is the slowest single row at peak? What happens to a payment at 23:59:59?',
    facts: [
      { v: '3 dates', l: 'on every entry: when it happened, on which business day it is booked, and from which day it counts for interest' },
      { v: '1 lock', l: 'on a customer account per booking is needed to prevent overspending. Internal accounts do not need it, so they can be split' },
      { v: '24 × 7', l: 'instant payments arrive during the end-of-day run, so the date must be data on the entry, not the state of the machine' }
    ]
  },
  intro: {
    what: 'The page about <a href="bank-accounts-ledger.html">accounts and double entry</a> explains the bookkeeping. This page opens the machine that does it for millions of accounts: its modules, its nightly cycle, how it grows, the kinds of product on the market, and how banks decide to buy, build or combine. Where the core sits among the other systems is on the <a href="bank-functional-map.html">functional map</a>.',
    analogy: { icon: '🎼', title: 'A player piano', text: 'The piano (engine) is built once and must never miss a key. The paper roll (product definition) decides the tune. With a good piano you change the roll every week. If each new tune needs a carpenter, you bought the wrong piano. If the roll can also reach into the strings, one bad roll breaks the instrument.' },
    steps: [
      { t: 'Party and arrangement', d: 'A <b>party</b> is a person or company. An <b>arrangement</b> is the contract: these parties, this product version, these conditions, from this date. One arrangement can have several <b>accounts</b>: principal, interest, fees. Keeping contract and account apart is what allows a joint account, a change of product, or a loan with three balances.' },
      { t: 'Product engine', d: 'Holds product versions: rates, tiers, fees, notice, limits, allowed currencies. Three styles exist: <b>parameters</b> only, parameters plus <b>custom code</b> at fixed points, or product logic written as <b>small programs</b> that the engine runs in a sandbox (some vendors call them smart contracts; there is no blockchain).' },
      { t: 'Limits and holds', d: 'Before anything is booked: is the account open, is the amount within the limit, are there funds? A <b>hold</b> reserves money for a card purchase or a payment in progress. This check and the booking must happen under the same lock.' },
      { t: 'Posting engine', d: 'Writes balanced, append-only entries, exactly once per business reference, and updates the balance in the same transaction. This is the hot path. Everything else can be slow.' },
      { t: 'Balances', d: 'There is no single “balance”. Booked, available, value-dated, at a past date: each answers another question. A core keeps the current ones ready and can rebuild every other one from postings and daily snapshots.' },
      { t: 'Interest and fees', d: 'Each day: value-dated balance × rate of the product version valid on that day ÷ day basis, stored with extra decimals. On the due date it is rounded once and booked. A late entry with an old value date triggers a recalculation.' },
      { t: 'End of day', d: 'Also called close of business (COB). A chain of jobs for one <b>business date</b>: accrue, charge, pay, age overdue loans, issue statements, take a snapshot, feed the general ledger, open the next date. Each job must be restartable. In a 24×7 core the payments continue meanwhile, on the next business date.' },
      { t: 'General ledger interface', d: 'Entries are mapped to finance accounts by product, currency, sign and legal entity, added up, and sent with a control total. Then the sum of all accounts is compared with the finance balance. A <a href="bank-functional-map.html">subledger</a> may sit between them.' }
    ],
    widget: 'bank-core-platforms-intro',
    terms: [
      ['arrangement', 'The agreement between parties and the bank about one product, with its own conditions and life cycle.'],
      ['product version', 'The definition of a product valid for a period. Old arrangements and old days keep their version.'],
      ['product engine / factory', 'The module that turns product definitions into behaviour: rates, fees, limits, schedules.'],
      ['position keeping', 'Maintaining balances for accounts or securities from the entries booked on them.'],
      ['hot account', 'An account that a large share of all entries touch, such as a clearing or fee account. Its row becomes the bottleneck.'],
      ['business date', 'The day to which the bank books. It changes when the bank says so, not at midnight on the server.'],
      ['COB / EOD', 'Close of business, end of day: the job chain that finishes a business date.'],
      ['stand-in', 'A small substitute that authorises payments from the last known balance while the core is not available, and delivers them later.'],
      ['accrual', 'Interest earned or owed but not yet paid. Calculated daily.'],
      ['capitalisation', 'Adding accrued interest to the account balance.'],
      ['multi-tenant', 'One running installation serves several banks with separated data. Typical for software as a service.'],
      ['exit plan', 'A tested way to leave a vendor with complete, readable data. EU rules for critical ICT services require one.']
    ]
  },
  visual: {
    title: 'Configure a product, replay a month',
    caption: 'Set rates, tier, fee and notice, then run 30 days. The upper line is the balance, the bars show the interest of each day. Below are the entries of the selected day and the general ledger. Watch three moments: day 12 (withdrawal, with or without notice), day 22 (a credit that counts from day 15), day 30 (fee, rounding, interest paid). The product and the amounts are invented; the arithmetic is exact.'
  },
  extras: [
    { id: 'bank-core-platforms-vendors', title: 'Who builds cores: a dated landscape', label: 'Vendors', caption: 'Public facts only, one neutral line each, with a link and a date. This market changes owners often: between February and June 2026 one large vendor alone sold or agreed to sell three business lines.' }
  ],
  gotchas: [
    { trap: 'Product parameters without versions', why: 'Someone changes the rate field from 1.00 to 1.25. Next night a back-valued correction recalculates last month, now with the new rate. Statements that were already sent become wrong.', fix: 'Never overwrite. Publish a new version with a validity period and store the version used in every accrual. Recalculation of a past day reads the version of <b>that</b> day.' },
    { trap: 'Product code that can do anything', why: 'If the rule for a savings bonus may call a web service, read the clock or write postings itself, its result cannot be repeated and one slow rule stops the end of day for everyone.', fix: 'Rules are pure functions: facts in, instructions out. The engine supplies the date, checks the instructions and books them. Then a rule can be unit-tested and replayed on last year’s data.' },
    { trap: 'Business date = <code>LocalDate.now()</code>', code: `// wrong: the server decides which day it is
entry.setBookingDate(LocalDate.now());
// right: the entity's calendar decides
entry.setBookingDate(businessCalendar.currentDate(legalEntity));`, lang: 'java', why: 'A bank with offices in Zurich and Singapore has two business dates at one moment. Weekends, holidays, a delayed close and month-end tests all need a date that is controlled.', fix: 'Business date per legal entity (or branch) as data, opened and closed by the end-of-day process. Keep the UTC timestamp as well: it answers a different question.' },
    { trap: 'Splitting customer accounts to make them faster', why: 'Sub-balances work for a clearing account because nobody checks funds there. On a customer account each slot holds a part of the money, so a payment of 80 can fail with 100 in the account, or two slots together can overspend.', fix: 'One row and one lock per customer account. Split only internal accounts without a funds check. A single customer account rarely gets more than a few entries per second; if one does (a large merchant), post its credits in small batches.' },
    { trap: 'End of day as one big transaction', why: 'After three hours account number 4,000,000 fails. Everything rolls back, the morning starts with yesterday’s balances, and vacuum has a mountain to clean.', fix: 'Partition by account range, commit in chunks, give each (job, business date, account) a unique key, and park failing accounts in an exception list. The other millions must finish.' },
    { trap: 'The core and the general ledger round differently', why: 'The core keeps 6 decimals per account. Finance receives a figure rounded per account and day. With a million accounts the two totals drift apart by thousands, and every month somebody books a “rounding difference”.', fix: 'Send the <b>change of the rounded running total</b>, not the rounded daily amount. The widget does this: accrued interest payable ends at exactly zero.' },
    { trap: 'Reading the core’s database directly', why: 'Forty reports and two apps select from core tables. Now an index, an upgrade or a table split needs forty teams to agree. The vendor may also refuse support.', fix: 'APIs for questions about now, events or change data capture into a read store for everything else. This is the first step of <a href="bank-core-modernisation.html">modernising the core</a>.' },
    { trap: 'Believing that “cloud-native” answers the business question', why: 'It tells you how the software is deployed. It does not tell you whether it supports your loan types, your tax, your month-end or your regulator’s reports. An older suite may cover far more functions, a newer core may be far easier to change.', fix: 'Compare on your ten hardest products and your five worst incidents, not on the architecture slide.' }
  ],
  scenarios: [
    { title: 'Payday stops at 3,000 bookings per second', symptom: 'On the 25th, credits queue up. CPU is at 30%, disks are calm. Adding application servers makes it worse. The database shows hundreds of sessions waiting for the same row.', cause: 'Every salary debits one clearing account. Its balance row is updated by each transaction, so all of them line up for one lock. The bank’s throughput is 1 divided by the time that lock is held.', fix: 'Split the internal account’s balance into slots and add them up when reading. Lock the customer row first and the hot row last, so it is held for the shortest time. In a small test of the function in the SQL tab (4 cores, 16 clients, local PostgreSQL 16), 16 slots gave about twice the throughput of one slot. The exact numbers mean nothing for your hardware; the lock queue does.', fixCode: `UPDATE balance_slot SET balance = balance + :amount
WHERE  account_id = :clearing AND slot = :entry_id % 16;    -- 16 rows instead of 1
SELECT sum(balance) FROM balance_slot WHERE account_id = :clearing;`, lang: 'sql' },
    { title: 'The end-of-day job ran twice', symptom: 'After a failover at 01:40 the operator restarts the accrual job. In the morning 1.3 million savings accounts show two days of interest for the same date.', cause: 'The job had no memory of its progress. The restart began at the first account again, and nothing in the table forbade a second accrual for the same account and day.', fix: 'Make repetition harmless: a primary key on account and business date, and <code>ON CONFLICT DO NOTHING</code>. Reverse the duplicates as entries, do not delete them.', fixCode: `CREATE TABLE accrual (
  account_id bigint, business_date date, amount numeric(18,6) NOT NULL,
  product_version int NOT NULL,
  PRIMARY KEY (account_id, business_date)      -- one accrual per account and day, for ever
);
-- Safe to run again after a crash: finished accounts are skipped, the rest is completed.
INSERT INTO accrual
SELECT b.account_id, b.business_date, round(b.value_balance * v.rate / v.day_basis, 6), v.version
FROM   eod_balance b
JOIN   product_version v ON v.product = b.product
       AND v.valid @> b.business_date          -- the version of THAT day, not today's
WHERE  b.business_date = date '2026-12-15' AND b.value_balance > 0
ON CONFLICT (account_id, business_date) DO NOTHING;`, lang: 'sql' },
    { title: 'Stand-in said yes too often', symptom: 'The core is down for a planned upgrade from 02:00 to 05:00. In the morning 900 accounts are overdrawn without an agreement, some of them by several card payments each.', cause: 'Stand-in authorised each payment against the balance copy of 02:00 and did not subtract what it had already approved. Its limit was also per payment, not per account.', fix: 'Stand-in keeps its own running reservation per account, a cap per account and per customer group, and a list of payment types it refuses. After recovery its approvals are delivered in order with their original references, so that a retry cannot book twice. Decide the accepted loss with the business <b>before</b> the outage.' },
    { title: 'The rate change that rewrote history', symptom: 'After a rate increase on 16 December the interest paid at year end is too high for everyone, and the auditors ask why November changed.', cause: 'The product table had one row per product. The job recalculated the whole quarter “to be safe” and used the current rate for each day.', fix: 'Versioned product definitions with non-overlapping validity periods, the version number stored on every accrual, and a regression test that recalculates a closed quarter and expects zero differences.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Two readings of “2% above 10,000, otherwise 1%”: per band, or on the whole balance. Interest for 30 days, ACT/365. Output?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal LIMIT = new BigDecimal("10000");
    static final BigDecimal LOW = new BigDecimal("0.01"), HIGH = new BigDecimal("0.02");

    static BigDecimal yearly(BigDecimal bal, boolean wholeBalance) {
        if (wholeBalance) return bal.multiply(bal.compareTo(LIMIT) > 0 ? HIGH : LOW);
        BigDecimal below = bal.min(LIMIT), above = bal.subtract(LIMIT).max(BigDecimal.ZERO);
        return below.multiply(LOW).add(above.multiply(HIGH));
    }
    public static void main(String[] a) {
        for (String b : new String[] {"10000", "10001", "14000"}) {
            BigDecimal bal = new BigDecimal(b);
            System.out.println(b + " bands=" + thirtyDays(yearly(bal, false)) + " whole=" + thirtyDays(yearly(bal, true)));
        }
    }
    static BigDecimal thirtyDays(BigDecimal y) {
        return y.multiply(new BigDecimal("30")).divide(new BigDecimal("365"), 2, RoundingMode.HALF_UP);
    }
}`, options: ['10000 bands=8.22 whole=8.22\n10001 bands=8.22 whole=16.44\n14000 bands=14.79 whole=23.01', '10000 bands=8.22 whole=16.44\n10001 bands=8.22 whole=16.44\n14000 bands=14.79 whole=23.01', '10000 bands=8.22 whole=8.22\n10001 bands=16.44 whole=16.44\n14000 bands=23.01 whole=23.01', '10000 bands=8.22 whole=8.22\n10001 bands=8.22 whole=8.22\n14000 bands=14.79 whole=14.79'], answer: 0, run: true, expect: '10000 bands=8.22 whole=8.22\n10001 bands=8.22 whole=16.44\n14000 bands=14.79 whole=23.01', explain: 'With the whole-balance method one extra unit doubles the interest: from 8.22 to 16.44. Both products are legitimate, but the contract must say which one it is, and the test cases must include the limit itself, one below and one above. In bands, 14,000 earns 10,000 × 1% + 4,000 × 2% = 180 a year, × 30/365 = 14.79.' },
    { kind: 'predict', q: 'Interest on 1,234.56 at 1.35% for 30 days: exact total, sum of daily rounded amounts, total sent to the general ledger as deltas, and the number of days with a delta of 0.04. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal balance = new BigDecimal("1234.56"), rate = new BigDecimal("0.0135");
        BigDecimal perDay = balance.multiply(rate).divide(new BigDecimal("365"), 10, RoundingMode.HALF_UP);
        BigDecimal exact = BigDecimal.ZERO, roundedDaily = BigDecimal.ZERO;
        BigDecimal glPosted = BigDecimal.ZERO; int glDays = 0;
        for (int day = 1; day <= 30; day++) {
            exact = exact.add(perDay);
            roundedDaily = roundedDaily.add(perDay.setScale(2, RoundingMode.HALF_UP));
            // the general ledger gets the change of the rounded running total
            BigDecimal delta = exact.setScale(2, RoundingMode.HALF_UP).subtract(glPosted);
            glPosted = glPosted.add(delta);
            if (delta.compareTo(new BigDecimal("0.04")) == 0) glDays++;
        }
        System.out.println(exact.setScale(2, RoundingMode.HALF_UP) + " " + roundedDaily + " " + glPosted + " " + glDays);
    }
}`, options: ['1.37 1.37 1.37 30', '1.37 1.50 1.50 0', '1.37 1.50 1.37 13', '1.50 1.50 1.37 17'], answer: 2, run: true, expect: '1.37 1.50 1.37 13', explain: 'One day is 0.0456615…. Rounded each day it is 0.05, and 30 × 0.05 = <b>1.50</b>: 13 cents too much on a single account. The delta method books 0.05 or 0.04 as needed (13 days of 0.04, 17 of 0.05) and always ends at the exact rounded total of <b>1.37</b>. Core and general ledger agree every day, not only at month end.' },
    { kind: 'predict', q: 'A credit of 2,000 is booked on day 22 with value date day 15. Rate 3.65%, so 10,000 earns 1.00 per day. Which accruals does the core book on days 21, 22 and 23?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

public class Main {
    record Move(int booked, int value, String amount) {}      // day numbers in one month

    static final List<Move> MOVES = List.of(
        new Move(1, 1, "10000"),
        new Move(22, 15, "2000"));                            // booked on day 22, counts from day 15

    /** Interest for days 1..d, using only what was booked by the evening of day d. */
    static BigDecimal accrued(int d) {
        BigDecimal sum = BigDecimal.ZERO;
        for (int day = 1; day <= d; day++) {
            BigDecimal bal = BigDecimal.ZERO;
            for (Move m : MOVES)
                if (m.booked() <= d && m.value() <= day) bal = bal.add(new BigDecimal(m.amount()));
            sum = sum.add(bal.multiply(new BigDecimal("0.0365")).divide(new BigDecimal("365"), 6, RoundingMode.HALF_UP));
        }
        return sum;
    }
    public static void main(String[] a) {
        for (int d : new int[] {21, 22, 23})
            System.out.println("day " + d + " accrual " + accrued(d).subtract(accrued(d - 1)).setScale(2, RoundingMode.HALF_UP));
    }
}`, options: ['day 21 accrual 1.00\nday 22 accrual 1.20\nday 23 accrual 1.20', 'day 21 accrual 1.00\nday 22 accrual 2.40\nday 23 accrual 1.20', 'day 21 accrual 1.00\nday 22 accrual 2.60\nday 23 accrual 1.20', 'day 21 accrual 1.20\nday 22 accrual 1.20\nday 23 accrual 1.20'], answer: 2, run: true, expect: 'day 21 accrual 1.00\nday 22 accrual 2.60\nday 23 accrual 1.20', explain: 'On day 22 the total for days 1 to 22 is recalculated with what is now known. Day 22 itself gives 1.20. Days 15 to 21 are seven days × 0.20 = 1.40 more than was booked before. Together <b>2.60</b>. No earlier accrual is edited. “Accrual of today = recalculated total − total booked so far” handles late credits, reversals and corrections with one formula.' },
    { kind: 'predict', q: 'A posting service with idempotency keys. The clearing account has 4 balance slots, the customer account has 1. What is printed?', code: `import java.util.*;

public class Main {
    record Request(String key, String debit, String credit, long cents) {}
    static final Map<String, Request> seen = new HashMap<>();
    static final Map<String, long[]> slots = new HashMap<>(Map.of("CLEARING", new long[4], "ANA", new long[1]));

    static String book(Request r) {
        Request first = seen.putIfAbsent(r.key(), r);
        if (first != null) return first.equals(r) ? "REPLAY" : "CONFLICT";
        long[] d = slots.get(r.debit()), c = slots.get(r.credit());
        int n = seen.size();                                   // entry number picks the slot
        d[n % d.length] += r.cents();
        c[n % c.length] -= r.cents();
        return "BOOKED";
    }
    public static void main(String[] a) {
        System.out.println(book(new Request("P-1", "CLEARING", "ANA", 5000)) + " "
            + book(new Request("P-1", "CLEARING", "ANA", 5000)) + " "
            + book(new Request("P-1", "CLEARING", "ANA", 5001)) + " "
            + book(new Request("P-2", "CLEARING", "ANA", 700)));
        System.out.println(Arrays.toString(slots.get("CLEARING")) + " " + slots.get("ANA")[0]);
    }
}`, options: ['BOOKED REPLAY REPLAY BOOKED\n[0, 5000, 700, 0] -5700', 'BOOKED REPLAY CONFLICT BOOKED\n[0, 5000, 700, 0] -5700', 'BOOKED REPLAY CONFLICT BOOKED\n[5700, 0, 0, 0] -5700', 'BOOKED BOOKED CONFLICT BOOKED\n[0, 10000, 0, 700] -10700'], answer: 1, run: true, expect: 'BOOKED REPLAY CONFLICT BOOKED\n[0, 5000, 700, 0] -5700', explain: 'Same key and same content: a harmless repeat. Same key and another amount: an error that somebody must see. Only two entries were booked, so they land in slots 1 and 2. The clearing balance is the <b>sum</b> of the slots: 5,700, equal and opposite to Ana’s side. (Debit positive, credit negative, amounts in cents.)' },
    { kind: 'concept', q: 'The entity’s business date is Friday 18 December. A customer pays by instant payment on Saturday at 11:00. Which dates should the entry carry?', options: ['Timestamp Saturday; booking date set by the entity’s calendar (often the next open business date); value date by the product and scheme rules', 'All dates Saturday, because that is when it happened', 'All dates Friday, because the bank is closed', 'No entry until Monday'], answer: 0, explain: 'The money must move now, so the entry exists now with its true timestamp. The accounting day is a decision of the bank’s calendar: some book weekends to the next business day, some keep a real seven-day calendar. Three dates, three questions.' },
    { kind: 'concept', q: 'Why is a ledger database such as TigerBeetle not a replacement for a core banking system?', options: ['It cannot store more than two accounts', 'It keeps accounts, transfers and balances, but no customers, products, interest rules, statements or tax', 'It does not support double entry', 'It works only in the cloud'], answer: 1, explain: 'It implements one block of the map very well: posting and balances. Everything that makes the entries mean something must come from other components. That can be a good trade if you are assembling a core, and a surprise if you expected a finished one.' },
    { kind: 'concept', q: 'Which of these is the strongest reason to use one integrated core for a private bank rather than a retail deposit core plus add-ons?', options: ['Private clients use fewer cards', 'Cash, securities, collateral and fees on assets are linked in almost every transaction', 'Private banks have more accounts', 'Interest is calculated differently'], answer: 1, explain: 'Buying a bond moves cash, a securities position, accrued interest, fees, tax and lending value at once. If five systems each hold one part, you reconcile them every day. That is why cores for this market put the portfolio at the centre. See <a href="bank-wealth-management.html">Wealth management</a>.' },
    { kind: 'concept', q: 'You must move 800 different savings products from an old core to a parameterised new one. What do you do first?', options: ['Write 800 product definitions', 'Ask the vendor for 800 extensions', 'Group the products by behaviour and find out which are still sold, then reduce', 'Migrate the balances and fix the interest later'], answer: 2, explain: 'Many old products differ only in name, start date or one rate. A few dozen parameter sets often cover most of them. The rest is a business decision: convert with the customer’s consent, let them run out, or build a rule. Migrating first and explaining interest differences later is the expensive order.' }
  ],
  interview: [
    { q: 'What is inside a core banking system?', a: '<p>Follow one savings account. <b>Party</b>: who. <b>Arrangement</b>: what was agreed. <b>Product version</b>: the rules at that time. <b>Account</b>: where money is recorded. <b>Limits and holds</b>: what is allowed now. <b>Posting engine</b>: writes balanced entries. <b>Balances</b>: derived from them. <b>Interest and fee engine</b>: turns balances and rules into new entries. <b>Statements</b>: tell the customer. <b>End-of-day control</b>: runs this for each business date. <b>General ledger interface</b>: tells finance.</p><p>Around it are teller screens, reports and interfaces that older cores also contain and newer ones leave out.</p>', fu: 'Which of these would you never split into separate services? (Funds check, hold, posting and balance.)', lvl: 'core' },
    { q: 'Why separate party, arrangement, account and product version?', a: '<ul><li>One arrangement can have two owners and a guarantor: party is not a column on the account.</li><li>A mortgage has principal, interest and fee accounts: account is not the contract.</li><li>A customer may switch from product A to B and keep the IBAN: the product is not a property fixed at birth.</li><li>Two customers with the “same” product may have different versions: conditions depend on the start date.</li></ul><p>If these are one table, every one of these cases becomes a special field.</p>', lvl: 'core' },
    { q: 'Parameters, code or smart-contract-style products: compare.', a: '<div class="tscroll"><table class="t"><tr><th>Style</th><th>How a product changes</th><th>Good</th><th>Hard</th></tr><tr><td>Parameters</td><td>Fill in rates, tiers, fees, periods</td><td>Product staff can do it, quick, safe</td><td>Only what the vendor thought of. After years: hundreds of flags that interact</td></tr><tr><td>Parameters + exits</td><td>Custom code at fixed points</td><td>Covers local rules</td><td>Exits must be retested at each upgrade. Many banks are stuck on old versions because of them</td></tr><tr><td>Product as code</td><td>A small program per product, versioned and tested, run in a sandbox</td><td>Any logic, normal engineering practice</td><td>Needs engineers, code review, performance care. Freedom can recreate the mess in a new language</td></tr></table></div><p>One public example of the third style writes products in Python. In every style the same three rules help: versions with validity, pure logic, and a replay of real months as a regression test.</p>', lvl: 'core' },
    { q: 'How would you build a posting engine in Postgres that is idempotent and fast?', a: '<ol><li><b>One transaction</b>: insert the entry with a unique business key, insert the postings, update balances, write the outbox event.</li><li><b>Retry</b>: <code>ON CONFLICT DO NOTHING</code>. If nothing was inserted, compare the content hash and return the first result.</li><li><b>Locks</b>: one row per customer account, always in the same order, hot internal rows last.</li><li><b>Hot accounts</b>: split internal balances into slots.</li><li><b>Append-only</b>: a trigger or missing rights forbid update and delete. Partition postings by booking month.</li><li><b>Proof</b>: scheduled checks that all postings add up to zero per currency and that cached balances equal the postings.</li></ol><p>To grow further, shard by account. Then an entry across two shards needs a clearing account in each shard and a second step, so each shard still balances alone. The full function is in the SQL tab.</p>', fu: 'When would you look at a dedicated ledger database? (When measured load on one ordered log of transfers exceeds what a tuned relational setup can do, and you accept that product data, queries and tooling live elsewhere.)', lvl: 'deep' },
    { q: 'Which balances does a core keep, and how do you get a balance for last 31 March quickly?', a: '<p><b>Booked</b> (all entries), <b>available</b> (booked minus holds plus overdraft), <b>value-dated</b> (entries that count by a given day, for interest), <b>cleared</b> or collected in some countries. Each may exist per currency.</p><p>For the past: a daily or monthly <b>snapshot</b> that names the last entry it contains, plus the entries after it. Reading by timestamp alone is a trap, because an entry with a lower id can commit later. Decide also which question is meant: balance as <b>known on</b> 31 March, or balance <b>for</b> 31 March with later corrections. Auditors usually want the first, interest needs the second.</p>', lvl: 'deep' },
    { q: 'What happens in the end-of-day run, and how does a core stay open 24 × 7?', a: '<p>Typical order: switch new entries to the next business date, wait for the last ones of the old date, accrue, book fees and due interest, process loan instalments and overdue loans, run standing orders, issue statements, snapshot, feed the general ledger, reconcile, close the date.</p><p>Staying open means three things. (1) The date is an attribute of each entry, so two business dates can be open for a short time. (2) The jobs read a <b>fixed set</b>: the snapshot of the closing date, not the live balance. (3) When the core itself is down, <b>stand-in</b> takes over with limits and its own reservations.</p><p>This is not optional for euro payments: since 9 October 2025 banks in the euro area that offer credit transfers have to be able to send instant ones as well.</p>', fu: 'How do you prove the close was complete? (Control totals: entries of the date, sum per currency, number of accounts accrued plus number on the exception list = number of accounts.)', lvl: 'deep' },
    { q: 'How does the core feed the general ledger?', a: '<p>A mapping turns (product, account role, currency, sign, legal entity) into a finance account. Entries are added up per day and combination and sent with a batch id, a count and a control total. The receiver rejects a batch id it already has.</p><p>Then the proof: for each control account, sum of customer accounts = general ledger balance. Watch overdrawn accounts: they are assets, so the total moves to another line when the sign changes. Details are in puzzle 3 of the <a href="bank-functional-map.html#puzzles">functional map</a>.</p><p>With several accounting standards, an accounting hub receives business events and creates parallel entries. The core should not know about it.</p>', lvl: 'core' },
    { q: 'What do multiple legal entities, currencies and time zones change in the design?', a: '<ul><li><b>Entity</b> on every account, entry and business date. An entry across two entities is really two entries with intercompany accounts, because each company’s books must balance alone.</li><li><b>Currency</b>: an entry balances per currency. A conversion uses a position account in each currency, so the bank’s exchange position is visible. Decimals differ: yen has 0, the Bahraini dinar has 3.</li><li><b>Time</b>: cut-offs and close per entity. A “global” end of day does not exist. Group reports take the last closed date of each entity and say so.</li><li><b>Data location</b>: some countries restrict where customer data may be stored or viewed. That can decide the number of installations.</li></ul>', lvl: 'deep' },
    { q: 'Describe the generations of core systems without marketing.', a: '<div class="tscroll"><table class="t"><tr><th>Generation</th><th>Typical shape</th><th>Still strong at</th><th>Usual pain</th></tr><tr><td>In-house on mainframe</td><td>COBOL or PL/I, files or hierarchical and relational databases, night batch</td><td>Volume, stability, exact fit</td><td>Knowledge in few heads, slow change, rules hidden in code</td></tr><tr><td>Packaged suite</td><td>One vendor for most functions, client/server origins, local extensions</td><td>Function coverage, local regulation</td><td>Upgrades with many modifications</td></tr><tr><td>Parameterised and service-enabled</td><td>Product factory, APIs, web interfaces, often the same vendor’s later release</td><td>Faster product change</td><td>Still one large database and release</td></tr><tr><td>Cloud-native</td><td>Services, events, frequent small releases, smaller functional core</td><td>Elastic operation, integration, automation</td><td>Bank must assemble the rest. Fewer decades of edge cases</td></tr></table></div><p>The generations overlap: a well-kept mainframe core can serve customers better than a badly configured new one. Date of birth is a risk indicator, not a verdict.</p>', lvl: 'core' },
    { q: 'Retail, corporate and private bank: why do they not all use the same core?', a: '<p><b>Retail</b>: millions of simple accounts, high daily volume, standard pricing. The core must be cheap per account and always available. <b>Corporate</b>: thousands of clients, groups of companies, pooling, bulk files, individual conditions, multi-bank views. The account is simple, the structure around it is not. <b>Private</b>: portfolios with cash, securities, funds and loans in many currencies, fees on assets, tax, collateral. The core is half a securities system. <b>Investment banks</b> run trading and settlement platforms and use a deposit core only at the edge.</p><p>Universal banks therefore often have two or three cores, and one group-wide customer master and general ledger above them.</p>', lvl: 'core' },
    { q: 'Software as a service or self-managed core: what changes for your team?', a: '<p><b>As a service</b> the vendor runs, patches and scales it. You get frequent releases that you cannot postpone for long, a shared platform with configuration limits, and little access to the database. Your work moves to integration, monitoring, tests before each release and vendor control. <b>Self-managed</b>, on premises or in your cloud account: more control and more work.</p><p>What you cannot outsource is the responsibility. In the EU, DORA has applied since 17 January 2025: a register of ICT providers, contract terms, tested exit, incident reporting. See <a href="bank-core-modernisation.html">Modernising the core</a>. Ask early for: export of all data in a documented format, recovery times that were tested, location of data, and who may see it.</p>', lvl: 'core' },
    { q: 'Build, buy or assemble: how do you decide?', a: '<div class="tscroll"><table class="t"><tr><th>Option</th><th>Fits when</th><th>Main risk</th></tr><tr><td>Buy a suite</td><td>Standard products, small IT team, need for wide function coverage soon</td><td>Dependence on one roadmap; modifications</td></tr><tr><td>Assemble: small core + best parts</td><td>Good engineers and architects, products that differ, API culture</td><td>You are the integrator. Reconciliation between parts</td></tr><tr><td>Build the ledger and product engine</td><td>Unusual scale or product, permanent strong team, software is the strategy</td><td>Decades of maintenance; audit; key people</td></tr><tr><td>Rent from a processor</td><td>Small bank or licence partner</td><td>Contract terms and exit</td></tr></table></div><p>Criteria to score: distance from standard products, cost per account over ten years, time until the first live customer, regulator’s expectations, exit cost, staff you really have. Test finalists with <b>your</b> ten hardest products and one month of real entries. A demo proves only that a demo exists.</p>', fu: 'What would make you change your mind after the decision? (Agree on stop criteria in advance: for example, parallel run differences above a limit after two months.)', lvl: 'deep' },
    { q: 'What do you test before trusting a core, or a new release of it?', a: '<ul><li><b>Arithmetic</b>: interest at tier limits, 29 February, month lengths, zero and negative rates, currencies with 0 and 3 decimals.</li><li><b>Time</b>: back value over month end and over a rate change, entries during the close, weekend, daylight-saving night.</li><li><b>Concurrency</b>: two withdrawals at once, retries after a timeout, same key with other content, hot accounts at payday volume.</li><li><b>Failure</b>: kill the end-of-day job at a random account and restart; lose a node during booking; stand-in on and off again.</li><li><b>Invariants after every test</b>: entries add up to zero, balances equal postings, core equals general ledger, no account without accrual.</li><li><b>Parallel run</b>: replay a real closed month in the new system and explain each cent of difference.</li></ul><p>Property-based tests are a good match: generate random entries in random order and check the invariants. An AI agent can propose cases from the product text, but the expected amounts must come from an independent calculation.</p>', lvl: 'core' },
    { q: 'Where do the facts on this page come from?', a: '<p>The structure of a core and the arithmetic are standard practice; the SQL and Java were run. Vendor and date facts were checked by web search in December 2026. I read <b>search extracts</b>, not the full documents. Ownership, versions and customer numbers change, so check them again before you use them. Customer counts are company statements.</p><ul class="sources"><li>Finastra sales: <a href="https://finastra.com/press-media/pollen-street-capital-acquire-universal-banking" target="_blank" rel="noopener">universal banking</a> (June 2026, closing not confirmed), <a href="https://www.finastra.com/press-media/cora-group-acquires-finastras-phoenix-core-system-malauzai-digital-banking-and-fusion" target="_blank" rel="noopener">Phoenix</a> (June 2026), <a href="https://www.bolsamania.com/nota-de-prensa/mercados/teciem-launches-with-significant-investment-to-grow-and-innovate-treasury-and-capital-markets-software-solutions--21589922.html" target="_blank" rel="noopener">treasury and capital markets, now Teciem</a> (February 2026). Press reports of September 2026 say that the owner, Vista, is <a href="https://www.thestar.com.my/tech/tech-news/2026/09/15/exclusive-vista-equity-exploring-strategic-options-for-financial-software-provider-finastra-sources-say" target="_blank" rel="noopener">looking at options for the rest</a>.</li><li><a href="https://www.sttinfo.fi/tiedote/69897392/avaloqs-acquisition-by-nec-successfully-completed?publisherId=58763726" target="_blank" rel="noopener">NEC completes the purchase of Avaloq</a> (December 2020)</li><li><a href="https://www.sec.gov/Archives/edgar/data/798354/000079835423000004/fisv-20221231.htm" target="_blank" rel="noopener">Fiserv annual report 2022</a> (Finxact, 1 April 2022)</li><li><a href="https://info.thoughtmachine.net/hubfs/%5BFINAL%5D%20Thought%20Machine%20Group%20Limited%202025%20Financial%20Statements.pdf" target="_blank" rel="noopener">Thought Machine 2025 financial statements</a></li><li><a href="https://release-catalog.apache.org/fineract/1.15.0/index.html" target="_blank" rel="noopener">Apache Fineract 1.15.0</a> (14 July 2026)</li><li><a href="https://docs.tigerbeetle.com/coding/two-phase-transfers/" target="_blank" rel="noopener">TigerBeetle: two-phase transfers</a></li><li><a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB: Instant Payments Regulation timeline</a></li><li>Each vendor card in the landscape has its own link.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Posting engine (Postgres)', lang: 'sql', code: `-- Signed amounts: debit +, credit -. Every entry sums to zero per currency.
CREATE TABLE account (
  id        bigint PRIMARY KEY,
  currency  char(3)  NOT NULL,
  kind      text     NOT NULL CHECK (kind IN ('CUSTOMER','INTERNAL')),
  slots     smallint NOT NULL DEFAULT 1 CHECK (slots >= 1),  -- >1 only for hot internal accounts
  overdraft numeric(18,2) NOT NULL DEFAULT 0
);
CREATE TABLE balance_slot (                    -- cached balance, split for hot accounts
  account_id bigint   NOT NULL REFERENCES account(id),
  slot       smallint NOT NULL,
  balance    numeric(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, slot)
);
CREATE TABLE entry (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idem_key     text  NOT NULL UNIQUE,
  request_hash text  NOT NULL,                 -- same key + other content = error, not replay
  booking_date date  NOT NULL,
  value_date   date  NOT NULL
);
CREATE TABLE posting (
  entry_id   bigint   NOT NULL REFERENCES entry(id),
  line_no    smallint NOT NULL,
  account_id bigint   NOT NULL REFERENCES account(id),
  amount     numeric(18,2) NOT NULL CHECK (amount <> 0),
  PRIMARY KEY (entry_id, line_no)
);
CREATE INDEX posting_by_account ON posting (account_id, entry_id);

CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'postings are append-only: book a reversal'; END $$;
CREATE TRIGGER posting_append_only BEFORE UPDATE OR DELETE ON posting
  FOR EACH ROW EXECUTE FUNCTION forbid_change();

-- p_accounts[i] receives p_amounts[i]. Returns the entry id; a retry returns the first id.
CREATE FUNCTION book(p_key text, p_hash text, p_booking date, p_value date,
                     p_accounts bigint[], p_amounts numeric[]) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE v_id bigint; v_hash text; r record; v_bal numeric;
BEGIN
  IF (SELECT count(*) FROM account WHERE id = ANY (p_accounts))
     <> (SELECT count(DISTINCT x) FROM unnest(p_accounts) x) THEN
    RAISE EXCEPTION 'unknown account'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_accounts, p_amounts) AS l(acc, amt)
             JOIN account a ON a.id = l.acc GROUP BY a.currency HAVING sum(l.amt) <> 0) THEN
    RAISE EXCEPTION 'entry does not balance'; END IF;

  INSERT INTO entry (idem_key, request_hash, booking_date, value_date)
  VALUES (p_key, p_hash, p_booking, p_value)
  ON CONFLICT (idem_key) DO NOTHING RETURNING id INTO v_id;   -- waits for a running first attempt
  IF v_id IS NULL THEN
    SELECT id, request_hash INTO v_id, v_hash FROM entry WHERE idem_key = p_key;
    IF v_hash <> p_hash THEN RAISE EXCEPTION 'key % reused with other content', p_key; END IF;
    RETURN v_id;
  END IF;

  INSERT INTO posting SELECT v_id, l.ord, l.acc, l.amt
  FROM unnest(p_accounts, p_amounts) WITH ORDINALITY AS l(acc, amt, ord);

  FOR r IN SELECT a.id, a.kind, a.overdraft, (v_id % a.slots)::smallint AS slot, sum(l.amt) AS amt
           FROM unnest(p_accounts, p_amounts) AS l(acc, amt) JOIN account a ON a.id = l.acc
           GROUP BY a.id ORDER BY a.kind, a.id   -- one fixed order (no deadlocks), hot rows last
  LOOP
    UPDATE balance_slot SET balance = balance + r.amt
    WHERE  account_id = r.id AND slot = r.slot RETURNING balance INTO v_bal;
    IF NOT FOUND THEN RAISE EXCEPTION 'no balance row for account %', r.id; END IF;
    IF r.kind = 'CUSTOMER' AND r.amt > 0 AND v_bal > r.overdraft THEN  -- customer = credit balance
      RAISE EXCEPTION 'insufficient funds on %', r.id; END IF;
  END LOOP;
  RETURN v_id;
END $$;`, note: 'Tested on PostgreSQL 16, also with 16 parallel clients: the invariants of the next tab held. Internal accounts use <code>slots &gt; 1</code>, customer accounts keep one row because the funds check needs the whole balance. In production add holds to the check, partition <code>posting</code>, and write an outbox row in the same transaction.' },
    { title: 'Snapshots and invariants (Postgres)', lang: 'sql', code: `-- Daily snapshot. "Upto" makes it repeatable: it covers exactly the entries it names.
CREATE TABLE balance_snapshot (
  account_id bigint, business_date date, balance numeric(18,2) NOT NULL, upto_entry bigint NOT NULL,
  PRIMARY KEY (account_id, business_date)
);

-- Balance now = last snapshot + everything booked since. Never a scan of ten years.
SELECT s.account_id, s.balance + coalesce(sum(p.amount), 0) AS balance
FROM  (SELECT DISTINCT ON (account_id) * FROM balance_snapshot
       WHERE account_id = 101 ORDER BY account_id, business_date DESC) s
LEFT  JOIN posting p ON p.account_id = s.account_id AND p.entry_id > s.upto_entry
GROUP  BY s.account_id, s.balance;

-- Invariant 1: the whole ledger nets to zero per currency.
SELECT a.currency, sum(p.amount) AS must_be_zero
FROM   posting p JOIN account a ON a.id = p.account_id GROUP BY a.currency;

-- Invariant 2: cached slots equal the postings. Must return no rows.
SELECT b.account_id, b.cached, coalesce(p.booked, 0) AS booked
FROM  (SELECT account_id, sum(balance) AS cached FROM balance_slot GROUP BY account_id) b
LEFT  JOIN (SELECT account_id, sum(amount) AS booked FROM posting GROUP BY account_id) p USING (account_id)
WHERE  b.cached <> coalesce(p.booked, 0);`, note: 'Take the snapshot while no entry with a lower id is still uncommitted, for example after the old business date has been closed for new entries. Otherwise a late commit falls between the snapshot and the delta. That is the same trap as in outbox polling.' },
    { title: 'Product: parameters plus pure rules (Java)', lang: 'java', code: `import java.math.*;
import java.util.*;

public class Main {
    // --- What a product designer may change without a release: parameters ---
    record Band(BigDecimal upTo, BigDecimal rate) {}                    // upTo == null: no upper end
    record Product(String code, int version, List<Band> bands, boolean wholeBalance, int dayBasis,
                   BigDecimal monthlyFee, BigDecimal feeFreeFrom, List<Rule> rules) {}

    // --- What needs a new piece of logic: a small, pure, versioned rule ---
    // A rule sees facts and returns wishes. It cannot write to the ledger.
    record Facts(int day, BigDecimal minBalance, BigDecimal accrued) {}
    record Instruction(String debit, String credit, BigDecimal amount, String text) {}
    interface Rule { List<Instruction> monthEnd(Product p, Facts f); }

    static final Rule MONTHLY_FEE = (p, f) -> f.minBalance().compareTo(p.feeFreeFrom()) >= 0 ? List.of()
        : List.of(new Instruction("CUSTOMER", "FEE_INCOME", p.monthlyFee(), "monthly fee"));
    static final Rule CAPITALISE = (p, f) -> List.of(new Instruction("ACCRUED_INTEREST_PAYABLE", "CUSTOMER",
        f.accrued().setScale(2, RoundingMode.HALF_UP), "interest paid"));

    static BigDecimal oneDay(Product p, BigDecimal balance) {
        if (balance.signum() <= 0) return BigDecimal.ZERO;
        BigDecimal yearly = BigDecimal.ZERO, from = BigDecimal.ZERO;
        for (Band b : p.bands()) {
            boolean last = b.upTo() == null || balance.compareTo(b.upTo()) <= 0;
            BigDecimal top = last ? balance : b.upTo();
            if (p.wholeBalance()) { if (last) { yearly = balance.multiply(b.rate()); break; } }
            else yearly = yearly.add(top.subtract(from).multiply(b.rate()));
            if (last) break;
            from = b.upTo();
        }
        return yearly.divide(BigDecimal.valueOf(p.dayBasis()), 6, RoundingMode.HALF_UP);
    }

    public static void main(String[] a) {
        var saver = new Product("SAVER", 3,
            List.of(new Band(new BigDecimal("10000"), new BigDecimal("0.01")), new Band(null, new BigDecimal("0.02"))),
            false, 365, new BigDecimal("3.00"), new BigDecimal("10000"), List.of(MONTHLY_FEE, CAPITALISE));

        // end-of-day balances of one month: 4 days 8,000 / 7 days 14,000 / 19 days 11,000
        BigDecimal accrued = BigDecimal.ZERO, min = null;
        for (int day = 1; day <= 30; day++) {
            BigDecimal bal = new BigDecimal(day < 5 ? 8000 : day < 12 ? 14000 : 11000);
            accrued = accrued.add(oneDay(saver, bal));
            min = min == null ? bal : min.min(bal);
        }
        var facts = new Facts(30, min, accrued);
        System.out.println("accrued " + accrued);
        saver.rules().forEach(r -> r.monthEnd(saver, facts).forEach(System.out::println));
    }
}`, note: 'Prints <code>accrued 10.575342</code>, a fee of 3.00 (the lowest balance was 8,000) and interest of 10.58. Rules return <b>instructions</b>; only the posting engine books. The product carries code and version, so an old month can be replayed with the old rules.' }
  ]
});
