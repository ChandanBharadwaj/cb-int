IA.register({
  track: 'domain',
  slug: 're-insurance-basics',
  title: 'Insurance & why reinsurance exists',
  tagline: 'An insurer collects many small, certain <b>premiums</b> and pays a few large, uncertain <b>claims</b>. That works while losses are many, small and independent. When one storm hits a hundred thousand policies at once, it stops working, so the insurer buys its own insurance: <b>reinsurance</b>.',
  tldr: {
    problem: 'Developers build premium, claims and accounting systems without knowing what the numbers mean. Then “premium” turns out to be four different numbers (written, earned, ceded, net), a loss ratio is computed on the wrong base, and nobody can say why the reinsurer does not simply pay the policyholder.',
    model: 'Insurance is <b>risk pooling</b>: premium in, claims and expenses out, the float invested in between. <b>Combined ratio</b> = loss ratio + expense ratio; under 100% is an underwriting profit. Reinsurance is a contract between two companies: the insurer (the <b>cedent</b>) passes part of its premium and losses to a <b>reinsurer</b>. Every number then exists three times: <b>gross</b>, <b>ceded</b>, <b>net</b> = gross − ceded.',
    hook: 'Say it in one line: “The policyholder buys certainty from the insurer. The insurer buys <b>capacity and stability</b> from the reinsurer. The policyholder never sees the second contract.”',
    facts: [
      { v: '100%', l: 'combined ratio break-even: below it the insurer makes an underwriting profit before any investment income' },
      { v: 'net = gross − ceded', l: 'the identity behind every reinsurance report, for premium, claims, reserves and commissions alike' },
      { v: '0', l: 'contracts between the policyholder and the reinsurer: the insurer stays fully liable even if its reinsurer does not pay' }
    ]
  },
  intro: {
    what: 'Nobody can predict whether <b>your</b> house burns down this year. But for 100 000 similar houses the number of fires is quite predictable. That is the <b>law of large numbers</b>: the average of many independent risks is stable. An insurer sells a promise (a <b>policy</b>) for a price (the <b>premium</b>), pools the premiums, and pays the unlucky few. Reinsurance repeats the same idea one level up, for the risks that are too big or too correlated for one insurer.',
    analogy: { icon: '🧯', title: 'A village fire fund, and the fund of funds', text: 'Each household pays a little into the village fire fund; the fund rebuilds the one house that burns. That works until a wildfire burns half the village in one night. So the villages of a whole country pay into a second, bigger fund that only pays when one village is overwhelmed. The second fund never talks to a household. It only deals with village funds.' },
    steps: [
      { t: 'Premium comes in first', d: 'The customer pays up front for cover over a period, usually 12 months. Premium <b>written</b> is the amount on the policy. Premium <b>earned</b> is the part of that period that has already passed. The rest is the <b>unearned premium reserve</b> (UPR), a liability: the insurer still owes that cover.' },
      { t: 'Claims go out later', d: 'A loss happens, is reported, gets a <b>case reserve</b> (the handler’s estimate of what is still to pay), and is paid over time. <b>Incurred</b> = paid + outstanding. For liability lines the payment can be many years after the premium.' },
      { t: 'Ratios tell the story', d: '<b>Loss ratio</b> = incurred losses ÷ earned premium. <b>Expense ratio</b> = commissions and running costs ÷ premium. <b>Combined ratio</b> = the sum. 95% means 5 of every 100 of premium is left as underwriting profit.' },
      { t: 'The float earns money', d: 'Between premium in and claims out the insurer holds the cash and invests it. A long-tail insurer can run a combined ratio slightly above 100% and still make a profit from investment income.' },
      { t: 'The insurer cedes part of it', d: 'Under a reinsurance contract the insurer (now called the <b>cedent</b> or ceding company) pays reinsurance premium and gets back a share of its losses. Usually a <b>broker</b> sits between them. The structures are in <a href="re-treaty-types.html">Treaty types</a>.' },
      { t: 'Reinsurers reinsure too', d: 'A reinsurer that has taken too much hurricane risk buys <b>retrocession</b> from a <b>retrocessionaire</b>. It is the same contract again, one more level up.' }
    ],
    widget: 're-insurance-basics-intro',
    terms: [
      ['cedent / ceding company', 'The insurer that buys reinsurance. To <b>cede</b> means to pass premium and risk to a reinsurer.'],
      ['written vs earned premium', 'Written: booked when the policy starts. Earned: the share of the cover period already elapsed. Ratios use earned premium for losses.'],
      ['UPR', 'Unearned premium reserve: premium received for cover not yet given. A liability on the balance sheet.'],
      ['incurred loss', 'Paid claims plus outstanding case reserves (and, in financial reporting, plus IBNR; see <a href="re-reserving-claims.html">Claims & reserving</a>).'],
      ['combined ratio', 'Loss ratio + expense ratio. Under 100% = underwriting profit; investment income is not included.'],
      ['short-tail / long-tail', 'How long after the premium the claims are finally paid. Property is short (months to 2 years). Liability is long (5 to 30 years or more).'],
      ['retrocession', 'Reinsurance bought by a reinsurer. The buyer is the retrocedent, the seller the retrocessionaire.'],
      ['hard / soft market', 'Hard: capacity is scarce, prices rise, terms tighten. Soft: plenty of capital, prices fall. Together they form the underwriting cycle.']
    ]
  },
  visual: {
    title: 'One year of an insurer, with and without reinsurance',
    caption: 'Set the premium, the normal (“attritional”) loss ratio and the size of one catastrophe. The upper row is the insurer on its own. The lower row has a catastrophe excess-of-loss cover: the reinsurer pays the part of the event between the retention and the top of the cover, for a price of 4% of premium. Watch the combined ratio and how much capital the year destroys. Set the catastrophe to zero to see what the cover costs in a quiet year.'
  },
  gotchas: [
    { trap: '“The reinsurer pays the policyholder”', why: 'There is no contract between them (no <b>privity</b>). The policyholder claims against the insurer. The insurer pays in full and then collects its recovery from the reinsurer. If the reinsurer fails or disputes the claim, the insurer still owes the policyholder everything.', fix: 'Model two separate obligations: the gross claim (insurer → policyholder) and the reinsurance recoverable (reinsurer → insurer). Rare exceptions exist, such as a <b>cut-through clause</b> that lets a policyholder claim directly if the insurer is insolvent. Treat them as exceptions.' },
    { trap: 'Loss ratio on written premium', why: 'A fast-growing book writes far more premium than it has earned. Losses ÷ written premium then looks excellent. The same book in run-off looks terrible. Losses arise from cover already given, so they belong to earned premium.', fix: 'Loss ratio = incurred ÷ <b>earned</b>. For the expense ratio state the convention: the US “trade basis” divides expenses by written premium, other reports use earned. Never mix the two silently in one dashboard.' },
    { trap: 'Mixing gross and net in one ratio', why: 'Net losses over gross premium (or the reverse) gives a number that means nothing. It happens when the claims system reports gross, the ledger reports net, and somebody joins them.', fix: 'Carry a <code>basis</code> (GROSS, CEDED, NET) on every measure and only divide like by like. Reconcile: net = gross − ceded, for premium and for losses, each period.' },
    { trap: '“Combined ratio under 100% means the company is profitable”', why: 'The combined ratio only measures underwriting. It ignores investment income, tax and reserve discounting. A liability insurer at 103% can be solidly profitable; a property insurer at 97% in a year without storms may be under-priced.', fix: 'Read it together with the line of business, the catastrophe load of the year and prior-year reserve movements. For catastrophe business look at a multi-year average.' },
    { trap: 'Paid is not incurred', why: 'Cash paid this year includes claims from earlier years, and this year’s losses are mostly still unpaid. Using paid amounts makes a new book look profitable and an old one look awful.', fix: 'Report paid, outstanding and incurred side by side, and say which one a number is. Performance uses incurred (and ultimate); liquidity uses paid.' },
    { trap: '“Reinsurance removes the risk”', why: 'It replaces insurance risk with <b>credit risk</b>: the reinsurer may be unable or unwilling to pay years later. It also leaves the losses below the retention and above the top of the cover with the cedent.', fix: 'Track reinsurance recoverables per reinsurer with its rating, ask for collateral where needed, spread a programme over many reinsurers, and screen counterparties (see <a href="sanc-screening.html">sanctions screening</a>: a recovery from a sanctioned reinsurer cannot simply be collected).' }
  ],
  scenarios: [
    { title: 'New product shows a 35% loss ratio, then 90% a year later', symptom: 'A product launched in October reports a 35% loss ratio at year end. Management celebrates. Twelve months later the same policies show 90%.', cause: 'The report divided incurred losses by <b>written</b> premium. Only three months of a twelve-month policy were earned at year end, so the denominator was four times too large. Late-reported claims did the rest.', fix: 'Compute earned premium per policy pro rata to the days of cover elapsed, and use it as the denominator. Add IBNR for claims not yet reported. Show written, earned and UPR as three separate columns so the growth effect is visible.' },
    { title: 'Net result is wrong after a large claim', symptom: 'A 20m fire claim is reserved in March. The gross loss ratio jumps as expected, but the net loss ratio jumps by the same amount although the claim is clearly covered by reinsurance.', cause: 'The ceded side was booked only when cash was recovered from reinsurers (paid basis), while the gross claim was booked on an incurred basis. The reinsurers’ share of the <b>outstanding</b> reserve was missing.', fix: 'Whenever a gross case reserve changes, recalculate the ceded reserve under the applicable treaties in the same transaction (or the same batch), and post both. Add a daily reconciliation: for every claim, ceded incurred must equal the treaty calculation on gross incurred.' },
    { title: 'One hailstorm, 14 000 claims, capital alarm', symptom: 'A motor and property insurer with a healthy 92% combined ratio receives 14 000 claims in two days after a hailstorm. The solvency ratio falls below the internal limit.', cause: 'The claims were not independent: one event hit many policies at once. The law of large numbers does not help with <b>accumulation</b>. The retention of the catastrophe cover had been raised at the last renewal to save premium.', fix: 'Tag every claim with a catastrophe event code from day one so the event total can be reported to reinsurers. Monitor accumulations by postcode zone. Size the retention against capital, not against last year’s premium saving. See <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>.' },
    { title: 'Reinsurer downgraded, recoverables questioned', symptom: 'Auditors ask for the amount recoverable from one reinsurer across all treaties and years. Finance needs three weeks and four spreadsheets to answer.', cause: 'Recoverables were stored per treaty and per broker account, with reinsurer names typed as free text (“XYZ Re”, “XYZ Reinsurance Ltd”, “XYZ Re (Zurich branch)”).', fix: 'One party master with a stable identifier (the LEI where it exists) and a legal-entity hierarchy. Every signed share points at a party id. Then exposure per reinsurer group is one query, and a rating change can trigger a collateral review.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Loss ratio uses earned premium, the expense ratio here uses written premium (trade basis). What does this print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal written = new BigDecimal("220");
        BigDecimal earned = new BigDecimal("200");
        BigDecimal incurred = new BigDecimal("130");
        BigDecimal expenses = new BigDecimal("66");
        BigDecimal lossRatio = pct(incurred, earned);
        BigDecimal expenseRatio = pct(expenses, written);
        System.out.println(lossRatio + " " + expenseRatio + " " + lossRatio.add(expenseRatio));
    }

    static BigDecimal pct(BigDecimal x, BigDecimal of) {
        return x.multiply(BigDecimal.valueOf(100)).divide(of, 1, RoundingMode.HALF_UP);
    }
}`, options: ['65.0 33.0 98.0', '59.1 30.0 89.1', '65.0 30.0 95.0', '59.1 33.0 92.1'], answer: 2, run: true, expect: '65.0 30.0 95.0', explain: '130 ÷ 200 = <b>65.0%</b> loss ratio. 66 ÷ 220 = <b>30.0%</b> expense ratio. Combined <b>95.0%</b>: an underwriting profit of 5 points. The other options divide by the wrong premium.' },
    { kind: 'predict', q: 'A 12-month policy with premium 3 650 starts on 1 October 2025. How much is earned and how much is unearned (UPR) at the close of 31 December 2025?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Main {
    public static void main(String[] a) {
        LocalDate start = LocalDate.of(2025, 10, 1);
        LocalDate end = start.plusYears(1);              // exclusive
        LocalDate asAt = LocalDate.of(2026, 1, 1);       // exclusive: close of 31 Dec
        BigDecimal premium = new BigDecimal("3650");
        long total = ChronoUnit.DAYS.between(start, end);
        long elapsed = ChronoUnit.DAYS.between(start, asAt);
        BigDecimal earned = premium.multiply(BigDecimal.valueOf(elapsed))
                .divide(BigDecimal.valueOf(total), 0, RoundingMode.HALF_UP);
        System.out.println("earned=" + earned + " upr=" + premium.subtract(earned));
    }
}`, options: ['earned=3650 upr=0', 'earned=920 upr=2730', 'earned=913 upr=2737', 'earned=910 upr=2740'], answer: 1, run: true, expect: 'earned=920 upr=2730', explain: 'October, November and December have 31 + 30 + 31 = <b>92</b> days out of 365. 3 650 × 92 ÷ 365 = <b>920</b> earned. The other 2 730 is a liability: cover the insurer still owes. (913 would be 3 ÷ 12 months; the daily “pro rata temporis” method is the usual one in systems.)' },
    { kind: 'predict', q: 'Premium 100, attritional losses 60, expenses 30, one catastrophe of 40. The cover pays 30 xs 10 (the part of the event between 10 and 40) and costs 4. Gross and net combined ratio?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal premium = bd(100), attritional = bd(60), expenses = bd(30), cat = bd(40);
        BigDecimal retention = bd(10), limit = bd(30), riPremium = bd(4);
        BigDecimal recovery = cat.subtract(retention).max(BigDecimal.ZERO).min(limit);
        BigDecimal gross = ratio(attritional.add(cat).add(expenses), premium);
        BigDecimal net = ratio(attritional.add(cat).subtract(recovery).add(expenses),
                premium.subtract(riPremium));
        System.out.println("gross=" + gross + " net=" + net);
    }

    static BigDecimal bd(int v) { return BigDecimal.valueOf(v); }

    static BigDecimal ratio(BigDecimal costs, BigDecimal prem) {
        return costs.multiply(bd(100)).divide(prem, 1, RoundingMode.HALF_UP);
    }
}`, options: ['gross=130.0 net=100.0', 'gross=130.0 net=104.2', 'gross=100.0 net=104.2', 'gross=130.0 net=134.0'], answer: 1, run: true, expect: 'gross=130.0 net=104.2', explain: 'Gross: (60 + 40 + 30) ÷ 100 = <b>130%</b>. The cover pays min(max(40 − 10, 0), 30) = 30, so net losses are 70. Net premium is 100 − 4 = 96. Net: (70 + 30) ÷ 96 = <b>104.2%</b>. The reinsurance turned a 30-point loss into a 4-point loss. Note that the net ratio is not simply “gross minus recovery”: the premium paid away shrinks the denominator too.' },
    { kind: 'concept', q: 'A homeowner’s insurer becomes insolvent after an earthquake. The insurer had 80% of its earthquake losses reinsured. Whom can the homeowner normally claim from?', options: ['The reinsurer, for 80% of the claim', 'The reinsurer, for 100% of the claim', 'Only the insurer (its estate or a guarantee scheme); the reinsurer pays the insurer’s estate', 'The broker who placed the reinsurance'], answer: 2, explain: 'The reinsurance contract is between insurer and reinsurer only. The reinsurer pays its share to the insolvent insurer’s estate, where it is shared among creditors according to local insolvency law. Only a special cut-through clause would change that.' },
    { kind: 'concept', q: 'Which line of business is the classic example of “long-tail”?', options: ['Household contents', 'Motor own damage', 'General liability / workers’ compensation', 'Crop hail'], answer: 2, explain: 'Liability and workers’ compensation claims can be reported years after the event (a disease from workplace exposure) and paid over decades. Property and hail claims are known and paid within months. The tail decides how much investment income the float earns and how uncertain the reserves are.' },
    { kind: 'concept', q: 'An insurer wants to grow its commercial property book quickly but has limited capital. Which reason for buying reinsurance fits best?', options: ['Catastrophe protection', 'Capacity and capital relief: ceding a share lets it write bigger risks and more premium on the same capital', 'Access to claims expertise', 'Exiting a book of business'], answer: 1, explain: 'Regulatory and rating-agency capital is driven by net exposure. Ceding a fixed share (a quota share, see <a href="re-treaty-types.html">Treaty types</a>) reduces net premium and net reserves, and the ceding commission helps fund acquisition costs. The other reasons are real, but they solve different problems.' },
    { kind: 'concept', q: 'After two years of heavy catastrophe losses, reinsurers’ capital is depleted. What happens at the next renewal, typically?', options: ['A soft market: prices fall as reinsurers compete', 'A hard market: prices rise, retentions go up, terms tighten', 'Nothing: reinsurance prices are fixed by regulators', 'Treaties are cancelled mid-term'], answer: 1, explain: 'Less capital means less capacity, so the price of capacity rises and reinsurers push cedents to keep more of each loss. High prices then attract new capital, capacity grows, and the market softens again. That is the underwriting cycle.' }
  ],
  interview: [
    { q: 'Explain insurance to me in one minute.', a: '<p>Many people face a small chance of a large loss. Each pays a premium into a pool; the pool pays those who suffer the loss. Because the risks are many and largely independent, total claims are predictable (law of large numbers), so the insurer can price the promise: expected claims + expenses + a margin for risk and profit. The insurer also invests the premium between receipt and claim payment. It must hold capital for the years when claims exceed the expectation.</p>', lvl: 'core' },
    { q: 'What is the combined ratio and why does everyone quote it?', a: '<p><b>Loss ratio</b> (incurred losses incl. loss adjustment expenses ÷ earned premium) + <b>expense ratio</b> (acquisition and administration costs ÷ premium). Example: 65% + 30% = 95%, a 5% underwriting margin. It is the standard single number for underwriting quality in property and casualty. Its limits: no investment income, sensitive to catastrophe years and to reserve releases from prior years.</p>', fu: 'Can an insurer with a 102% combined ratio be profitable? Yes, if investment income on the float exceeds the 2-point underwriting loss, which is typical for long-tail lines in times of high interest rates.', lvl: 'core' },
    { q: 'Written vs earned premium: why do systems need both?', a: '<p>Written premium is booked at inception and drives cash, commission and growth figures. Earned premium is recognised over the cover period (normally pro rata per day) and is the revenue that matches the losses of the period. The difference is the unearned premium reserve. A system stores the policy period and the written amount, and <b>derives</b> earned premium as at any date. Storing only monthly earned amounts makes mid-term changes and cancellations painful.</p>', lvl: 'core' },
    { q: 'Paid, outstanding, incurred: define them.', a: '<ul><li><b>Paid</b>: cash already paid on the claim.</li><li><b>Outstanding</b> (case reserve): the handler’s current estimate of what is still to be paid on that known claim.</li><li><b>Incurred</b> = paid + outstanding.</li></ul><p>On top comes IBNR, an actuarial estimate for claims not yet reported or not yet reserved enough. <b>Ultimate</b> = paid + outstanding + IBNR. More in <a href="re-reserving-claims.html">Claims & reserving</a>.</p>', lvl: 'core' },
    { q: 'Why does an insurer buy reinsurance?', a: '<ul><li><b>Capacity</b>: write a 200m factory with 20m of own appetite.</li><li><b>Volatility and catastrophe protection</b>: cap the cost of one event or one bad year.</li><li><b>Capital relief</b>: lower net exposure means less required capital and a better solvency ratio.</li><li><b>Expertise</b>: pricing help and data for new lines or unusual risks, especially in life and health.</li><li><b>Exit</b>: transfer a discontinued book (for example with a loss portfolio transfer) to free capital and attention.</li></ul>', lvl: 'core' },
    { q: 'Who are the parties in a reinsurance transaction?', a: '<p><b>Policyholder</b> → <b>insurer</b> (the cedent) → <b>reinsurer</b> → <b>retrocessionaire</b>. Between cedent and reinsurer usually a <b>reinsurance broker</b> (intermediary) who designs the programme, places it with a panel of reinsurers and often handles accounts and cash. Each arrow is a separate contract. The policyholder is party only to the first one.</p>', fu: 'So who bears the loss if the reinsurer fails? The cedent. Its liability to policyholders is unchanged; it becomes a creditor of the reinsurer.', lvl: 'core' },
    { q: 'What do gross, ceded and net mean?', a: '<p><b>Gross</b>: the insurer’s business before reinsurance. <b>Ceded</b>: the part passed to reinsurers. <b>Net</b>: what the insurer keeps, gross − ceded. It applies to premium, paid claims, reserves and commission. From the reinsurer’s side the cedent’s ceded business is its <b>assumed</b> (inward) business; what the reinsurer passes on is <b>retroceded</b>.</p>', lvl: 'core' },
    { q: 'How do property & casualty and life & health reinsurance differ?', a: '<p><b>P&C</b>: annual contracts, losses driven by events and accidents; property is short-tail and exposed to catastrophes, casualty is long-tail and exposed to inflation and legal change. <b>Life & health</b>: long-duration contracts (10 to 40 years), risks are mortality, longevity, morbidity and lapse; results emerge slowly, data is per insured life, and reinsurers often provide underwriting manuals and financing (see <a href="re-life-health.html">Life & health reinsurance</a>). The accounting, data model and reserving methods differ enough that systems are usually separate.</p>', lvl: 'core' },
    { q: 'What is the underwriting cycle?', a: '<p>Prices swing with the supply of capital. After large losses or poor investment returns, capital is scarce: a <b>hard market</b> with rising rates, higher retentions and tighter wordings. Good results attract capital (including capital-market investors, see <a href="re-cat-pricing-capital.html">cat bonds and ILS</a>), competition returns and the market <b>softens</b>. Most treaties renew annually, with 1 January the largest date, so prices reset quickly (see <a href="re-contract-lifecycle.html">Contract lifecycle</a>).</p>', lvl: 'deep' },
    { q: 'What is retrocession and what can go wrong with it?', a: '<p>Reinsurance of a reinsurer. It lets reinsurers manage their own peak exposures, such as US hurricane. The danger is opacity: if reinsurers retrocede to each other in circles, nobody knows where a loss finally lands, and one event comes back to the same balance sheets several times. The London market “LMX spiral” of the late 1980s is the textbook case. Systems therefore track <b>net-of-retro</b> accumulations and counterparties carefully.</p>', lvl: 'deep' },
    { q: 'How would you model premium earning in a database?', a: '<p>Store facts, derive earnings. A <code>policy_version</code> row holds period start, period end, written premium and currency; endorsements and cancellations are new versions with an effective date. Earned premium as at date D is a function: premium × days elapsed ÷ days in period, clamped to 0..1. Persist monthly snapshots for reporting, but keep them reproducible from the versions. Non-uniform risks (a construction project, a seasonal hurricane cover) need an explicit earning pattern instead of straight-line.</p>', fu: 'How do you handle a mid-term cancellation? Insert a version that shortens the period and carries the return premium; earned to date stays, UPR drops to zero.', lvl: 'deep' },
    { q: 'What risk does the cedent keep after buying reinsurance?', a: '<ul><li>Losses below the retention and above the top of the cover.</li><li><b>Credit risk</b> on reinsurance recoverables, mitigated by ratings, diversification across a panel, collateral and funds withheld.</li><li><b>Basis and wording risk</b>: the treaty may exclude what the policy covers.</li><li><b>Timing</b>: it pays the policyholder first and collects later.</li></ul><p>Capital regimes charge for the credit risk, so recoverables are tracked per reinsurer legal entity (see <a href="bank-risk-capital.html">risk & capital</a> for the banking parallel).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Gross / ceded / net as a type (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

/** One measure on all three bases. Net is derived, never stored separately. */
record Amounts(BigDecimal gross, BigDecimal ceded) {
    BigDecimal net() { return gross.subtract(ceded); }
    Amounts plus(Amounts o) { return new Amounts(gross.add(o.gross), ceded.add(o.ceded)); }
}

enum Basis { GROSS, CEDED, NET }

record UnderwritingYear(Amounts earnedPremium, Amounts incurredLoss, Amounts expenses) {

    /** Combined ratio in percent on one basis. Like is only ever divided by like. */
    BigDecimal combinedRatio(Basis b) {
        BigDecimal prem = pick(earnedPremium, b);
        BigDecimal cost = pick(incurredLoss, b).add(pick(expenses, b));
        return cost.multiply(BigDecimal.valueOf(100)).divide(prem, 1, RoundingMode.HALF_UP);
    }

    private static BigDecimal pick(Amounts a, Basis b) {
        return switch (b) {
            case GROSS -> a.gross();
            case CEDED -> a.ceded();
            case NET -> a.net();
        };
    }
}
// ceded "expenses" are negative for the cedent: the ceding commission it receives
// reduces its net expenses.`, note: 'Putting the basis in the type stops the classic bug of dividing net losses by gross premium.' },
    { title: 'Policies, earning and UPR (Postgres)', lang: 'sql', code: `CREATE TABLE policy_version (
  policy_id        bigint      NOT NULL,
  version_no       int         NOT NULL,
  line_of_business text        NOT NULL,          -- PROPERTY, MOTOR, LIABILITY ...
  period_start     date        NOT NULL,
  period_end       date        NOT NULL,          -- exclusive
  written_premium  numeric(18,2) NOT NULL,
  currency         char(3)     NOT NULL,
  valid_from       timestamptz NOT NULL DEFAULT now(),
  valid_to         timestamptz,                   -- null = current version
  PRIMARY KEY (policy_id, version_no),
  CHECK (period_end > period_start)
);

-- Written, earned and unearned premium as at a reporting date.
SELECT line_of_business,
       sum(written_premium)                         AS written,
       sum(round(written_premium * earned_frac, 2)) AS earned,
       sum(written_premium - round(written_premium * earned_frac, 2)) AS upr
FROM (
  SELECT pv.*,
         greatest(0, least(1,
           (DATE '2026-01-01' - period_start)::numeric / (period_end - period_start))) AS earned_frac
  FROM policy_version pv
  WHERE valid_to IS NULL
    AND period_start < DATE '2026-01-01'
) x
GROUP BY line_of_business;`, note: 'Earned premium is derived from the period, so a correction to the period fixes every later report.' },
    { title: 'Combined ratio by line, gross and net (Postgres)', lang: 'sql', code: `-- fact_uw(line_of_business, period, measure, basis, amount)
--   measure: EARNED_PREMIUM | INCURRED_LOSS | EXPENSE      basis: GROSS | CEDED
WITH p AS (
  SELECT line_of_business,
         sum(amount) FILTER (WHERE measure = 'EARNED_PREMIUM' AND basis = 'GROSS') AS prem_g,
         sum(amount) FILTER (WHERE measure = 'EARNED_PREMIUM' AND basis = 'CEDED') AS prem_c,
         sum(amount) FILTER (WHERE measure <> 'EARNED_PREMIUM' AND basis = 'GROSS') AS cost_g,
         sum(amount) FILTER (WHERE measure <> 'EARNED_PREMIUM' AND basis = 'CEDED') AS cost_c
  FROM fact_uw
  WHERE period = '2026'
  GROUP BY line_of_business
)
SELECT line_of_business,
       round(100 * cost_g / nullif(prem_g, 0), 1)                         AS combined_gross,
       round(100 * (cost_g - coalesce(cost_c, 0))
                 / nullif(prem_g - coalesce(prem_c, 0), 0), 1)            AS combined_net
FROM p
ORDER BY line_of_business;` }
  ]
});
