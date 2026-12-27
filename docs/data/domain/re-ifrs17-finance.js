IA.register({
  track: 'domain',
  slug: 're-ifrs17-finance',
  title: 'IFRS 17 & reinsurance finance',
  tagline: 'An insurer is paid today for a promise that may last 30 years. <b>When has it earned its profit?</b> IFRS 17 answers: not on the day of sale, but <b>as cover is provided</b>. Expected losses are the exception. They are shown at once. Everything else in the standard, and in the systems behind it, follows from these two sentences.',
  tldr: {
    problem: 'Finance asks for a “CSM roll-forward per group of contracts, by annual cohort, with locked-in rates”. The administration system knows policies and premiums, the actuaries know cash flows in a model, the ledger knows accounts. None of them can produce the number alone, and the three totals do not agree on the second day of the close.',
    model: 'Liability = <b>fulfilment cash flows</b> (expected future payments minus receipts, discounted, plus a <b>risk adjustment</b>) + <b>contractual service margin</b> (CSM, the unearned profit). Each period: CSM opening + interest ± changes in future estimates − <b>release</b> for service provided = closing. The CSM cannot go below zero: the excess is a loss now, tracked as a <b>loss component</b>. Short contracts may use the simpler <b>premium allocation approach</b>.',
    hook: '“Good news is spread over the years of cover. Bad news hits today. The CSM is the <b>shock absorber</b> between the two, and when it is used up the group is onerous.”',
    facts: [
      { v: '1 Jan 2023', l: 'annual periods beginning on or after this date: first mandatory application of IFRS 17, which replaced IFRS 4' },
      { v: '≤ 1 year apart', l: 'contracts issued more than one year apart may not be in the same group: the annual cohort rule (the EU allows an exemption for certain contracts)' },
      { v: '0', l: 'floor of the contractual service margin for contracts issued; anything beyond it is a loss in profit or loss' }
    ]
  },
  intro: {
    what: 'Before IFRS 17, insurers in different countries, and even inside one group, measured the same contract in different ways. Premium was often called revenue on the day it was due, including money that would simply be paid back to the customer. IFRS 17 gives one method. The balance sheet shows what the promise is worth today; the income statement shows the <b>service</b> given in the period. The short version is in <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>. This page goes through the calculation and the systems. For the words <i>written</i>, <i>earned</i> and <i>incurred</i> see <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>.',
    analogy: { icon: '🎓', title: 'A five-year school paid in advance', text: 'Parents pay 1 000 on day one. The school expects to spend 800, and adds 50 because costs are uncertain. The remaining 150 is its margin. It would be wrong to report 150 profit on the first day, because no lesson has been given. So the margin is put in a jar and a part is taken out each year. If teachers become more expensive, the jar pays first. If the jar is empty and costs still rise, the school must report the full expected loss immediately, not slowly over the remaining years.' },
    steps: [
      { t: 'Sort contracts into groups', d: '<b>Portfolio</b>: similar risks managed together (for example, property treaties Europe). Split by <b>expected profitability</b> (onerous from the start, no significant possibility of becoming onerous, the rest) and by <b>annual cohort</b>. This group is the unit of all later steps. Once formed, it stays.' },
      { t: 'Estimate the cash flows', d: 'All future premiums, claims and directly related costs within the <b>contract boundary</b>, as a probability-weighted mean. No hidden prudence.' },
      { t: 'Discount them', d: 'Payments in ten years are worth less today. The curve reflects the features of the liability (currency, duration, liquidity). The rate at the start is also kept as the <b>locked-in rate</b>.' },
      { t: 'Add the risk adjustment', d: 'What the company asks for bearing <b>non-financial</b> uncertainty, such as claims being higher or later than expected. The method is chosen by the company, and the matching confidence level must be disclosed.' },
      { t: 'Find the margin', d: 'Premium inflow minus discounted outflows minus risk adjustment. Positive: it becomes the <b>CSM</b>, no profit on day one. Negative: the group is <b>onerous</b> and the loss is booked on day one.' },
      { t: 'Roll it forward each period', d: 'Add interest at the locked-in rate. Adjust for changes in estimates of <b>future</b> service. Release a part to profit according to <b>coverage units</b>: the amount of service given this period compared with what is still to come.' },
      { t: 'Show the result', d: '<b>Insurance revenue</b> − <b>insurance service expenses</b> ± the result of reinsurance held = <b>insurance service result</b>. The effect of time and interest rates is shown separately as <b>insurance finance income or expenses</b>.' },
      { t: 'Post, reconcile, explain', d: 'A <b>subledger</b> turns the movements into journal entries. The movement table must connect opening and closing balance line by line. That table is published in the notes.' }
    ],
    widget: 're-ifrs17-finance-intro',
    terms: [
      ['fulfilment cash flows (FCF)', 'Expected future cash flows, discounted, plus the risk adjustment.'],
      ['CSM', 'Contractual service margin: profit expected but not yet earned. Part of the liability.'],
      ['coverage units', 'The measure for how much service is given in a period, for example sum insured × time in force.'],
      ['onerous group', 'A group whose expected outflows exceed inflows. The loss is recognised immediately.'],
      ['loss component', 'A memo balance that remembers the loss already recognised, so that it can be reversed and is not counted again as revenue.'],
      ['LRC / LIC', 'Liability for remaining coverage (service still to give) and liability for incurred claims (events that have happened, including IBNR).'],
      ['GMM', 'General measurement model, also called building block approach: the full method with CSM.'],
      ['PAA', 'Premium allocation approach: the simplified method for short contracts. Close to the old unearned premium method.'],
      ['VFA', 'Variable fee approach: a variant for contracts in which the customer shares in investment returns. Not available for reinsurance contracts.'],
      ['reinsurance contract held', 'Reinsurance bought (we are the cedent). Measured and shown separately from the contracts it covers.'],
      ['subledger', 'A detailed ledger between the source systems and the general ledger; here by group, cohort and movement type.']
    ]
  },
  visual: {
    title: 'CSM roll-forward: spread the profit, take the loss',
    caption: 'One group of contracts, premium 1 000 received at the start, five years of equal cover, 4% locked-in interest. Set the expected cost and the risk adjustment, then let the cost estimate change in year 2 and again in year 4. A small rise only lowers the margin of later years. A large one empties the CSM, the group turns onerous and the excess is a loss in that year. Simplified: all figures are present values, and the loss component is run off evenly.'
  },
  gotchas: [
    { trap: 'Netting a bad group against a good one', why: 'Cohort 2025 has a CSM of 200, cohort 2026 turned onerous with a loss of 60. A report by product shows +140 and no problem. IFRS 17 does not allow that: groups are measured separately, and the loss of 60 goes to profit or loss.', fix: 'Carry the group key (portfolio, profitability class, cohort) on every record from day one. Test that no aggregation step before the measurement removes it. The user may see totals, but the calculation never nets across groups.' },
    { trap: 'Putting every change into the CSM', why: 'Three kinds of change exist. Estimates of <b>future</b> service adjust the CSM. Differences in <b>past or current</b> service (this year’s claims were higher) go straight to profit or loss. Changes in <b>discount rates</b> are finance effects. A single “change in liability” column cannot be posted.', fix: 'Run the actuarial model in steps and store the liability after each: opening, new business, expected movement, experience, assumption changes, interest rates. Each step gets a movement type, and the rules engine maps the type to accounts.' },
    { trap: 'Using today’s rate for CSM interest', why: 'In the general model the CSM earns interest at the rate <b>locked in</b> when the group was first recognised. If the engine takes the current curve, the CSM moves with the market and the profit pattern changes without any economic reason.', fix: 'Store the locked-in curve per group as an immutable record. For a group filled over several months it is a weighted average, fixed when the cohort closes. Keep the current curve for the fulfilment cash flows.' },
    { trap: 'Assuming that a 12-month treaty qualifies for the PAA', why: 'The premium allocation approach is open to groups whose contracts cover one year or less, or where the result would not differ materially from the general model. A 12-month treaty on a <a href="re-contract-lifecycle.html">risks-attaching</a> basis covers 12-month policies that start up to its last day: coverage of up to 24 months.', fix: 'Derive the coverage period from the basis and the underlying policy term, not from the treaty dates. If it is longer than a year, document the test that the result is not materially different, or use the general model.' },
    { trap: '“Revenue = written premium”', why: 'Insurance revenue is the part of the consideration that belongs to the service of the period. It leaves out <b>investment components</b> (amounts paid back to the customer in all circumstances). In reinsurance, commissions that do not depend on claims normally reduce revenue. Written 100 with 30 fixed commission can mean 70 of revenue, spread over the cover.', fix: 'Keep written premium as a business metric and build a bridge: written → earned → less commission and investment components → insurance revenue. Classify each commission type once in a policy paper and store the class in the treaty data.' },
    { trap: 'Mirroring the gross contract for reinsurance held', why: 'A cedent’s purchased cover is its own contract with its own group, boundary and dates. Its CSM can be a net <b>cost</b> or a net <b>gain</b>, and either is spread over the cover: there is no “onerous reinsurance held”. If the underlying group is onerous, a <b>loss-recovery component</b> books the reinsurer’s share at the same time.', fix: 'Model reinsurance held as separate groups with a link and a coverage percentage to the underlying ones. Example: underlying loss 50, 40% quota share already in place → 20 of recovery income in the same period.' },
    { trap: 'Rebuilding last quarter with today’s data', why: 'Prior-period corrections, a re-mapped portfolio or a new model version change the opening balance. Then opening is not equal to last closing, and the published movement table does not add up.', fix: 'Freeze each closing: input snapshot, model version, curves, mapping version, results. Corrections come in as movements of the current period with a reason. A hard check compares opening with last approved closing before anything else runs.' }
  ],
  scenarios: [
    { title: 'Opening balance does not equal last closing', symptom: 'On day 3 of the Q2 close the CSM opening balance is 4.1m lower than the Q1 closing balance. The movement table cannot be published.', cause: 'In May a treaty was moved from portfolio “Property” to “Engineering” in the contract system. The engine read the current mapping, so the whole history of that treaty moved to another group.', fix: 'Grouping is decided at initial recognition and is not reassessed. Store the group assignment with the contract as an immutable fact, separate from management hierarchies that may change. If the assignment was wrong, correct it by a documented adjustment and not by editing the mapping.' },
    { title: 'A profitable portfolio reports a loss', symptom: 'The property portfolio is expected to earn 12m, yet the quarter shows an onerous loss of 3m. The business unit calls it a system error.', cause: 'It is not an error. One group, 2026 cohort of a new line, was priced below its expected cost. The other groups stay profitable, but their CSM is released over time while the loss is recognised at once.', fix: 'Explain with the group view: loss 3m today, reversal over the coverage period. For the next renewal give underwriters an onerous test at quote time: expected FCF of the deal in its future group. A pricing signal that arrives with the close is three months late.' },
    { title: 'Actuarial liability and ledger differ by 1.7m', symptom: 'The actuarial system says the liability for incurred claims is 412.3m, the ledger says 414.0m. Both teams are sure of their number.', cause: 'Three things at once: claims paid on the last two days were in the ledger but not in the actuarial extract (1.1m), a US dollar block was translated at the average instead of the closing rate (0.4m), and a manual journal from last quarter was never reversed (0.2m).', fix: 'Reconcile by <b>group, currency and movement type</b>, not only in total. Use one cut-off timestamp for all extracts. Keep manual journals in the subledger with owner, reason and automatic reversal date. Explain a difference by its components until the rest is below tolerance.', fixCode: `SELECT group_id, currency, movement_type,
       coalesce(a.amount, 0) AS actuarial, coalesce(l.amount, 0) AS ledger,
       coalesce(a.amount, 0) - coalesce(l.amount, 0) AS diff
FROM      actuarial_movement a
FULL JOIN ledger_movement   l USING (period, group_id, currency, movement_type)
WHERE period = '2026-Q2'
AND   abs(coalesce(a.amount, 0) - coalesce(l.amount, 0)) > 1000
ORDER BY abs(coalesce(a.amount, 0) - coalesce(l.amount, 0)) DESC;`, lang: 'sql' },
    { title: 'The rerun posts everything twice', symptom: 'A failed batch is restarted on the last night of the close. In the morning insurance revenue is double for 60 groups.', cause: 'The posting job generated new journal numbers in each run. The general ledger accepted both sets, since nothing told it that they came from the same event.', fix: 'Give each entry a key built from the business event: run id, group, movement type, account, currency. A unique constraint rejects the second posting. A new run of the same period does not add; it posts the <b>difference</b> to what was posted before. This is the pattern from <a href="bank-accounts-ledger.html">Accounts, ledgers & double entry</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'CSM at the start 150. Interest 4% on the opening balance, five equal years of cover. In year 2 the estimate of future costs rises by 40. What is the closing CSM after year 1 and year 2?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal r2(BigDecimal x) { return x.setScale(2, RoundingMode.HALF_UP); }

    public static void main(String[] a) {
        BigDecimal csm = new BigDecimal("150.00");
        BigDecimal[] costIncrease = { BigDecimal.ZERO, new BigDecimal("40") };
        int yearsOfCover = 5;
        StringBuilder sb = new StringBuilder();
        for (int y = 0; y < costIncrease.length; y++) {
            BigDecimal interest = r2(csm.multiply(new BigDecimal("0.04")));
            BigDecimal before = csm.add(interest).subtract(costIncrease[y]);
            BigDecimal release = before.divide(BigDecimal.valueOf(yearsOfCover - y), 2, RoundingMode.HALF_UP);
            csm = before.subtract(release);
            sb.append(csm).append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}`, options: ['120.00 60.00', '124.80 93.59', '124.80 67.34', '126.00 64.80'], answer: 2, run: true, expect: '124.80 67.34', explain: 'Year 1: 150 + 6 = 156; one fifth, 31.20, is released → <b>124.80</b>. Year 2: 124.80 + 4.99 = 129.79; minus 40 = 89.79; one <b>quarter</b> (four years are left including this one), 22.45, is released → <b>67.34</b>. The 40 does not hit profit in year 2 directly. It lowers the release of every remaining year.' },
    { kind: 'predict', q: 'Same group, same moment: 129.79 of CSM after interest in year 2. Now the cost estimate rises by 150 instead of 40. One year later it falls by 30. What is the state after each change (release ignored)?', code: `import java.math.BigDecimal;

public class Main {
    static BigDecimal csm = new BigDecimal("129.79"), loss = BigDecimal.ZERO;

    /** amount > 0: future service becomes more expensive. */
    static BigDecimal change(BigDecimal amount) {
        BigDecimal net = csm.subtract(loss).subtract(amount);   // CSM and loss component never coexist
        BigDecimal newLoss = net.negate().max(BigDecimal.ZERO);
        BigDecimal profitEffect = loss.subtract(newLoss);
        csm = net.max(BigDecimal.ZERO);
        loss = newLoss;
        return profitEffect;
    }

    public static void main(String[] a) {
        BigDecimal p1 = change(new BigDecimal("150"));
        String s = "csm=" + csm.signum() + " loss=" + loss + " pnl=" + p1;
        BigDecimal p2 = change(new BigDecimal("-30"));
        System.out.println(s + " | csm=" + csm + " pnl=" + p2);
    }
}`, options: ['csm=0 loss=20.21 pnl=-150 | csm=30.00 pnl=0', 'csm=0 loss=0 pnl=0 | csm=9.79 pnl=0', 'csm=-1 loss=20.21 pnl=-20.21 | csm=9.79 pnl=30.00', 'csm=0 loss=20.21 pnl=-20.21 | csm=9.79 pnl=20.21'], answer: 3, run: true, expect: 'csm=0 loss=20.21 pnl=-20.21 | csm=9.79 pnl=20.21', explain: 'The CSM absorbs 129.79, the rest of <b>20.21</b> is a loss today. When estimates improve by 30, the first 20.21 <b>reverses</b> the loss through profit, and only the remaining 9.79 builds a CSM again. An engine without a loss component would put the full 30 into the CSM and report the wrong profit for years.' },
    { kind: 'predict', q: 'A quota share is accounted for under the premium allocation approach. Written premium for the year is 12.0m, the ceding commission is a fixed 25% that does not depend on claims, and half of the cover has been provided at the reporting date. What does the reinsurer show as insurance revenue, and what as the liability for remaining coverage if everything was paid at the start?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal written = new BigDecimal("12000000");
        BigDecimal net = written.multiply(new BigDecimal("0.75"));   // fixed commission reduces the consideration
        BigDecimal revenue = net.multiply(new BigDecimal("0.50"));
        BigDecimal remainingCoverage = net.subtract(revenue);
        System.out.println(revenue.setScale(0) + " " + remainingCoverage.setScale(0));
    }
}`, options: ['4500000 4500000', '6000000 6000000', '12000000 0', '9000000 4500000'], answer: 0, run: true, expect: '4500000 4500000', explain: 'The commission is not contingent on claims, so economically the reinsurer sells the cover for 9.0m. Half is earned: <b>4.5m</b> revenue, <b>4.5m</b> stays as liability for remaining coverage. A dashboard that shows 12.0m “premium” next to 4.5m “revenue” is not wrong, but it needs the bridge between the two.' },
    { kind: 'concept', q: 'Market interest rates rise by one percentage point. Under the general model, where does the effect on the liability appear?', options: ['In the CSM', 'In insurance revenue', 'In insurance finance income or expenses (profit or loss, or partly other comprehensive income by policy choice)', 'Nowhere until claims are paid'], answer: 2, explain: 'Discount-rate changes are financial, not a change in future <b>service</b>. They do not adjust the CSM in the general model, which keeps its locked-in rate. The company may choose, per portfolio, to show the whole effect in profit or loss or to split it with other comprehensive income (OCI).' },
    { kind: 'concept', q: 'A cedent buys reinsurance for a net cost of 100 over five years. How is it treated under IFRS 17?', options: ['A loss of 100 on day one, because reinsurance held is onerous', 'The net cost is deferred as the CSM of the reinsurance held and spread over the cover', 'It is deducted from insurance revenue of the underlying contracts', 'It is not recognised until a claim is recovered'], answer: 1, explain: 'For reinsurance held the CSM may be a net cost or a net gain, and both are spread as service is received. The amounts are shown separately from the underlying contracts and are not netted with their revenue. (There is an exception for the net cost of covering events that have already happened, which is an expense at once.)' },
    { kind: 'concept', q: 'Why must a cohort not contain contracts issued more than a year apart?', options: ['To save storage', 'Because regulators renew licences yearly', 'So that profitable old contracts cannot hide losses on new ones for ever', 'Because discount curves exist only for one year'], answer: 2, explain: 'Without cohorts a group could be open for decades. New unprofitable business would be paid for by old margins and nobody would see it. With annual cohorts each generation shows its own result. The EU endorsed the standard with an optional exemption for certain contracts whose customers share returns across generations or whose cash flows are matched.' },
    { kind: 'concept', q: 'Which balance exists under IFRS 17 but not under US GAAP’s LDTI rules for traditional life contracts?', options: ['The contractual service margin', 'Discounted future cash flows', 'Annual review of assumptions', 'Grouping by issue year'], answer: 0, explain: 'LDTI keeps a <b>net premium</b> model: a ratio of benefits to premiums, capped at 100%, updated for experience. Profit emerges as a percentage of premium. There is no explicit CSM and no explicit risk adjustment. The other three exist in both worlds, with different details.' }
  ],
  interview: [
    { q: 'Explain IFRS 17 to a developer in two minutes.', a: '<p>An insurance contract is measured as the sum of what we expect to pay and receive (discounted), an amount for uncertainty, and the profit we have not earned yet. The last part is the <b>CSM</b>. It is released as cover is given. If a group of contracts is expected to lose money, the loss is recognised immediately. Contracts are measured in <b>groups</b> by portfolio, profitability and year of issue. The income statement separates the <b>insurance service result</b> from the <b>finance result</b>. For systems it means: cash flows by group and cohort, frozen starting rates, a movement table that connects two closings, and a subledger.</p>', lvl: 'core' },
    { q: 'Walk me through a CSM roll-forward with numbers.', a: '<p>Premium 1 000, discounted outflows 800, risk adjustment 50: CSM 150, day-one profit 0.</p><ul><li><b>Year 1</b>: 150 + 4% interest 6 = 156. One of five equal coverage units is used: release 31.20. Closing 124.80.</li><li><b>Year 2</b>: + interest 4.99 = 129.79. Future costs up by 40: 89.79. Release one quarter = 22.45. Closing 67.34.</li></ul><p>If the increase had been 150, the CSM would be 0 and 20.21 would be an immediate loss, carried as a loss component.</p>', fu: 'What determines the release pattern? Coverage units: the quantity of benefits and the expected coverage period. For term life often sum assured in force; for a one-event cover simply time. A pattern by seasonal risk is debated; the standard speaks of service provided, not of expected claims.', lvl: 'core' },
    { q: 'What are portfolios, groups and annual cohorts, and where do they live in the data?', a: '<p><b>Portfolio</b>: contracts with similar risks that are managed together. Each is split at least into: onerous at initial recognition; no significant possibility of becoming onerous later; remaining. Then by issue date, at most one year apart. The group is fixed at initial recognition. In the data it is a key such as <code>PROP-TTY-EU | REMAINING | 2026 | EUR</code>, assigned once, stored immutably with reason and date, and carried through actuarial model, subledger and disclosure.</p>', lvl: 'core' },
    { q: 'General model or premium allocation approach?', a: '<p>The <b>PAA</b> may be used if each contract in the group covers one year or less, or if the liability for remaining coverage would not differ materially from the general model. It needs no CSM: the liability is premiums received minus revenue recognised (and minus acquisition costs, unless they are expensed). Example: 1 200 received on 1 October for 12 months: at year end revenue 300, liability 900. Claims that have happened are measured with expected cash flows, discounting and a risk adjustment as usual. If facts suggest the group is onerous, an extra liability is booked.</p>', fu: 'Why do reinsurers struggle here? Risks-attaching treaties run up to 24 months, and multi-year deals are common, so eligibility has to be tested rather than assumed.', lvl: 'core' },
    { q: 'What is the risk adjustment and how is it calculated?', a: '<p>Compensation for bearing uncertainty about the amount and timing of <b>non-financial</b> cash flows. IFRS 17 prescribes no method. Common ones: a percentile of the loss distribution (for example set at a chosen confidence level), tail value at risk, or <b>cost of capital</b>: required capital per future year × a cost rate, discounted. The company must disclose the confidence level that matches its result. It reflects the company’s own view of diversification. It is released as the risk expires.</p>', lvl: 'deep' },
    { q: 'How are reinsurance contracts held treated differently from contracts issued?', a: '<ul><li>Separate groups, separate presentation; not netted against the gross contracts.</li><li>CSM may be a net cost or a net gain. No onerous concept.</li><li>The cash flow estimate includes the <b>risk that the reinsurer does not pay</b>.</li><li>The risk adjustment is the risk that has been passed on.</li><li><b>Loss-recovery component</b>: if underlying contracts are onerous when recognised and the cover is already in place, the expected share is income at the same time.</li><li>Boundaries differ: a treaty that takes policies written over the next year includes expected future policies.</li></ul><p>For a reinsurer the same rules apply twice: inward treaties are contracts issued, retrocession is reinsurance held.</p>', lvl: 'deep' },
    { q: 'How does insurance revenue differ from written premium?', a: '<p>Written premium counts contracts signed. Insurance revenue counts service delivered. In the general model it is built from the liability side: expected claims and expenses of the period + release of risk adjustment + release of CSM + a share of the premium that recovers acquisition costs. It excludes <b>investment components</b>. Control total: over the life of a group, revenue equals the premiums received, adjusted for financing and without investment components. Analysts still ask for premium volumes, so both numbers are published with a bridge.</p>', lvl: 'core' },
    { q: 'What are the transition approaches?', a: '<p>On first application every existing group needed an opening CSM. <b>Full retrospective</b>: as if IFRS 17 had always applied; needs data back to the day of issue. If impracticable, a choice of <b>modified retrospective</b> (permitted simplifications, close to the full result) or <b>fair value</b> (CSM = fair value minus fulfilment cash flows). The choice shapes the profit of old business for decades, so systems must keep a <b>transition flag</b> per group; the notes show these CSM balances separately.</p>', lvl: 'deep' },
    { q: 'Compare IFRS 17 with US GAAP LDTI and with solvency balance sheets.', a: '<ul><li><b>IFRS 17</b>: current estimates, explicit risk adjustment, explicit CSM. Purpose: show performance over time.</li><li><b>US GAAP, LDTI</b> (long-duration contracts): updated assumptions, discounting with an upper-medium-grade bond yield, a net premium ratio capped at 100%, no CSM. Rate effects in OCI. Effective for larger SEC filers for fiscal years beginning after 15 December 2022, for others after 15 December 2024. <b>Short-duration</b> contracts keep unearned premium and mostly undiscounted claims reserves.</li><li><b>US statutory</b>: for the regulator, conservative, with prescribed or principle-based reserves and assets that may not count.</li><li><b>Solvency II / Swiss Solvency Test</b>: market-consistent best estimate plus risk margin. Expected future profit increases <b>own funds</b> immediately; there is no CSM. See <a href="re-cat-pricing-capital.html">capital</a>.</li></ul><p>One group may need all four from the same cash flows. So compute the cash flows once and apply several measurement layers.</p>', lvl: 'deep' },
    { q: 'How would you design the subledger?', a: '<p><b>Input</b>: accounting events, not account numbers. <code>CSM_RELEASE, group G, period P, 22.45 EUR</code>. <b>Rules engine</b>: a table maps (event type, measurement model, contract role, accounting standard) to debit and credit accounts, with effective dates and approval. <b>Journal</b>: append-only, balanced per event and currency, idempotency key. <b>Aggregation</b>: to the general ledger by account and entity, with a drill-down key back to the event. <b>Multi-standard</b>: the same event can post into parallel ledgers for IFRS, local law and tax. <b>Versions</b>: each run has a status (draft, approved, posted), and a rerun posts differences.</p>', fu: 'Why not let the actuarial system post directly? Accounting rules change on a different schedule and are owned by finance; auditors want to test one rule table, not formulas inside a model.', lvl: 'deep' },
    { q: 'What does a close calendar look like, and what can you automate?', a: '<p>Working days around period end. A typical order: cut-off and data freeze → contract, premium and claims extracts → data quality gate → curves and exchange rates approved → actuarial runs → CSM engine → subledger posting → reconciliation and analysis of change → adjustments → approval → disclosure. Model it as a <b>dependency graph</b> with owner, planned time and evidence per task. Automate extracts, checks, postings, reconciliations and the first draft of comments. Keep human: assumptions, materiality, sign-off. The estimate lifecycle for late cedent accounts is in <a href="re-contract-lifecycle.html">Contract lifecycle & technical accounting</a>.</p>', lvl: 'core' },
    { q: 'Which reconciliations prove the numbers?', a: '<ul><li><b>Continuity</b>: opening = last approved closing, per group.</li><li><b>Completeness</b>: every in-force contract is in exactly one group, every group is in the run.</li><li><b>Cash</b>: premiums and claims used in the roll-forward = cash and technical bookings in the ledger.</li><li><b>Footing</b>: opening + all movements = closing, in contract currency, before translation.</li><li><b>Actuarial to ledger</b>: per group, currency and movement type.</li><li><b>Ledger to disclosure</b>: the published tables tie to accounts.</li><li><b>Life-time test</b>: total profit of a finished group is the same under every standard; only the timing differs. A strong test in development.</li></ul>', lvl: 'deep' },
    { q: 'Where could Python and AI agents help in this area?', a: '<p><b>Variance commentary</b>: an agent queries the movement table, finds the groups that explain most of the change, and drafts “CSM fell 12m, of which 9m from the lapse assumption in group X” with the query behind each figure. Numbers come from SQL, never from the language model. <b>Contract classification</b>: propose the coverage period, investment components and commission type from the wording, for review by accounting. <b>Test generation</b>: edge cases for the rules table. Do not let a model choose the accounting; the reasoning must be reproducible for an audit.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from, and what may change?', a: '<p>I checked these points through search results in December 2026 and saw <b>search extracts, not the full documents</b>. The numbers in the examples are invented. For a real contract the standard and your auditor decide.</p><ul><li><a href="https://www.ifrs.org/issued-standards/list-of-standards/ifrs-17-insurance-contracts.html" target="_blank" rel="noopener">IFRS Foundation, IFRS 17 Insurance Contracts</a> and its <a href="https://www.ifrs.org/content/dam/ifrs/publications/html-standards/english/2026/issued/ifrs17-ie.html" target="_blank" rel="noopener">illustrative examples</a></li><li><a href="https://eur-lex.europa.eu/eli/reg/2021/2036/oj/eng" target="_blank" rel="noopener">Regulation (EU) 2021/2036</a>: EU adoption with the optional annual-cohort exemption</li><li><a href="https://soaconnect1.soa.org/sections/reinsurance/reinsurance-newsletter/2021/february/rsn-2021-02-cheung" target="_blank" rel="noopener">Society of Actuaries, reinsurance held and the loss-recovery component</a></li><li><a href="https://viewpoint.pwc.com/dt/us/en/fasb_financial_accou/asus_fulltext/2020/asu2020_11/ASU_2020_11/asu2020_11.html" target="_blank" rel="noopener">FASB ASU 2020-11</a>: LDTI effective dates</li><li><a href="https://edge.sitecorecloud.io/millimaninc5660-milliman6442-prod27d5-0001/media/Milliman/PDFs/2022-Articles/7-5-22_IFRS-17-and-LDTI.pdf" target="_blank" rel="noopener">Milliman, IFRS 17 and LDTI (2022)</a></li><li><a href="https://www.ifrs.org/projects/work-plan/post-implementation-review-of-ifrs-17-insurance-contracts/" target="_blank" rel="noopener">IFRS Foundation, post-implementation review of IFRS 17</a>: in preparation at the end of 2026, with a public request for information expected in 2027</li></ul><p>Also watch <b>IFRS 18</b>, the new standard for the layout of the income statement, for annual periods from 1 January 2027. For India see <a href="cmp-reinsurance.html">Reinsurance: India & peers</a>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'CSM roll-forward with loss component (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

import static java.math.BigDecimal.ZERO;

enum MovementType { INTEREST, FUTURE_SERVICE_CHANGE, LOSS_RECOGNISED, LOSS_REVERSED, CSM_RELEASE }

record GroupKey(String portfolio, String profitability, int cohort, String currency) { }

record Movement(GroupKey group, String period, MovementType type, BigDecimal amount) { }

/** At most one of csm and lossComponent is above zero. */
record MarginState(BigDecimal csm, BigDecimal lossComponent) { }

record PeriodInput(String period, BigDecimal lockedInRate,
                   BigDecimal futureCostIncrease,          // > 0: future service got more expensive
                   BigDecimal unitsNow, BigDecimal unitsLater) { }

record PeriodResult(MarginState closing, List<Movement> movements) { }

final class CsmEngine {
    static PeriodResult roll(GroupKey g, MarginState open, PeriodInput in) {
        List<Movement> out = new ArrayList<>();
        BigDecimal csm = open.csm(), loss = open.lossComponent();

        BigDecimal interest = money(csm.multiply(in.lockedInRate()));
        csm = csm.add(interest);
        add(out, g, in, MovementType.INTEREST, interest);

        // One signed margin: positive part is CSM, negative part is the loss component.
        BigDecimal net = csm.subtract(loss).subtract(in.futureCostIncrease());
        BigDecimal newCsm = net.max(ZERO), newLoss = net.negate().max(ZERO);
        add(out, g, in, MovementType.FUTURE_SERVICE_CHANGE, newCsm.subtract(csm));
        if (newLoss.compareTo(loss) > 0) add(out, g, in, MovementType.LOSS_RECOGNISED, newLoss.subtract(loss));
        if (newLoss.compareTo(loss) < 0) add(out, g, in, MovementType.LOSS_REVERSED, loss.subtract(newLoss));
        csm = newCsm;

        BigDecimal release = csm.multiply(in.unitsNow())
                .divide(in.unitsNow().add(in.unitsLater()), 2, RoundingMode.HALF_UP);
        csm = csm.subtract(release);
        add(out, g, in, MovementType.CSM_RELEASE, release.negate());

        return new PeriodResult(new MarginState(csm, newLoss), List.copyOf(out));
        // The systematic run-off of the loss component happens with the release of expected claims (not shown).
    }

    private static void add(List<Movement> out, GroupKey g, PeriodInput in, MovementType t, BigDecimal amount) {
        if (amount.signum() != 0) out.add(new Movement(g, in.period(), t, amount));
    }

    private static BigDecimal money(BigDecimal x) { return x.setScale(2, RoundingMode.HALF_UP); }
}`, note: 'The engine returns movements, not only a new balance. The subledger, the disclosure table and the reconciliation all read the same movements.' },
    { title: 'Event-driven subledger with a rule table (Postgres)', lang: 'sql', code: `CREATE TABLE posting_rule (
  event_type    text NOT NULL,             -- CSM_RELEASE, LOSS_RECOGNISED ...
  contract_role text NOT NULL,             -- ISSUED, HELD
  model         text NOT NULL,             -- GMM, PAA
  ledger        text NOT NULL,             -- IFRS, LOCAL
  line_no       int  NOT NULL,
  account       text NOT NULL,
  side          char(1) NOT NULL CHECK (side IN ('D','C')),
  valid_from    date NOT NULL,
  valid_to      date NOT NULL DEFAULT 'infinity',
  approved_by   text NOT NULL,
  PRIMARY KEY (event_type, contract_role, model, ledger, line_no, valid_from)
);

INSERT INTO posting_rule VALUES
 ('CSM_RELEASE',    'ISSUED','GMM','IFRS',1,'LRC_CSM',            'D','2023-01-01','infinity','fin.control'),
 ('CSM_RELEASE',    'ISSUED','GMM','IFRS',2,'INSURANCE_REVENUE',  'C','2023-01-01','infinity','fin.control'),
 ('LOSS_RECOGNISED','ISSUED','GMM','IFRS',1,'INS_SERVICE_EXPENSE','D','2023-01-01','infinity','fin.control'),
 ('LOSS_RECOGNISED','ISSUED','GMM','IFRS',2,'LRC_LOSS_COMPONENT', 'C','2023-01-01','infinity','fin.control');

CREATE TABLE journal_line (
  event_id   uuid NOT NULL,                -- deterministic: hash(run scope, group, period, event type)
  ledger     text NOT NULL,
  line_no    int  NOT NULL,
  group_id   text NOT NULL,
  period     text NOT NULL,
  account    text NOT NULL,
  debit      numeric(20,2) NOT NULL DEFAULT 0,
  credit     numeric(20,2) NOT NULL DEFAULT 0,
  currency   char(3) NOT NULL,
  posted_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, ledger, line_no), -- the second posting of the same event is rejected
  CHECK (debit >= 0 AND credit >= 0 AND (debit = 0 OR credit = 0))
);

INSERT INTO journal_line (event_id, ledger, line_no, group_id, period, account, debit, credit, currency)
SELECT e.event_id, r.ledger, r.line_no, e.group_id, e.period, r.account,
       CASE r.side WHEN 'D' THEN e.amount ELSE 0 END,
       CASE r.side WHEN 'C' THEN e.amount ELSE 0 END, e.currency
FROM   accounting_event e
JOIN   posting_rule r ON r.event_type = e.event_type AND r.contract_role = e.contract_role AND r.model = e.model
 AND   e.period_end BETWEEN r.valid_from AND r.valid_to
WHERE  e.run_id = :run_id AND e.status = 'APPROVED'
ON CONFLICT DO NOTHING;

-- Every event must have found a rule, and every event must balance.
SELECT e.event_id, e.event_type FROM accounting_event e
WHERE e.run_id = :run_id AND NOT EXISTS (SELECT 1 FROM journal_line j WHERE j.event_id = e.event_id);`, note: 'accounting_event.amount is a positive size here; the direction is part of the event type. An event without a rule must stop the close, not vanish.' },
    { title: 'Movement table with continuity check (Postgres)', lang: 'sql', code: `-- margin_movement(group_id, period_no, movement_type, amount)    margin_balance(group_id, period_no, csm, status)
WITH t AS (
  SELECT group_id, period_no,
         sum(amount) FILTER (WHERE movement_type = 'NEW_BUSINESS')          AS new_business,
         sum(amount) FILTER (WHERE movement_type = 'INTEREST')              AS interest,
         sum(amount) FILTER (WHERE movement_type = 'FUTURE_SERVICE_CHANGE') AS estimate_change,
         sum(amount) FILTER (WHERE movement_type = 'FX')                    AS fx,
         sum(amount) FILTER (WHERE movement_type = 'CSM_RELEASE')           AS release,
         sum(amount)                                                        AS total
  FROM margin_movement
  WHERE movement_type NOT IN ('LOSS_RECOGNISED', 'LOSS_REVERSED')
  GROUP BY group_id, period_no)
SELECT t.*, o.csm AS opening, c.csm AS closing,
       coalesce(o.csm, 0) + t.total - c.csm AS unexplained
FROM t
JOIN      margin_balance c ON c.group_id = t.group_id AND c.period_no = t.period_no
LEFT JOIN margin_balance o ON o.group_id = t.group_id AND o.period_no = t.period_no - 1
                          AND o.status = 'APPROVED'
WHERE coalesce(o.csm, 0) + t.total <> c.csm;      -- must return no rows`, note: 'The comparison is exact on purpose. Amounts are rounded once, when a movement is created, so sums cannot drift.' }
  ]
});
