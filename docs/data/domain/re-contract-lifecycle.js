IA.register({
  track: 'domain',
  slug: 're-contract-lifecycle',
  title: 'Contract lifecycle & technical accounting',
  tagline: 'A treaty is negotiated once a year and then lives for decades as a stream of <b>accounts</b>: premium, commission and claims reported by the cedent, usually every quarter, often on spreadsheets. <b>Technical accounting</b> turns those accounts into balances per contract; <b>financial accounting</b> settles them in cash.',
  tldr: {
    problem: 'The contract says “20% line, losses occurring, 30% provisional commission, minimum and deposit premium”. The system books a 16% share, a claim in the wrong year, a commission that changes two years later and a premium that is only a deposit. Without the vocabulary, each of these looks like a bug in the data.',
    model: 'Lifecycle: <b>submission → quote → placement → bind → inception → accounts and claims → expiry/renewal → run-off</b>. Data model: <b>programme → treaty → section/layer → share (signed line)</b>, versioned by endorsements. Accounting: the cedent reports <b>bordereaux</b> and <b>statements of account</b>; the reinsurer books them per contract and underwriting year, estimates what has not arrived yet, and matches cash to balances.',
    hook: 'Three questions place any booking: <b>which contract year</b> does it belong to (risks attaching or losses occurring), <b>which share</b> is ours (signed, not written), and is the figure <b>actual or estimated</b>?',
    facts: [
      { v: '1 January', l: 'the main treaty renewal date; 1 April (Japan), 1 June and 1 July (Florida and wider US, Australia and New Zealand) are the other major ones' },
      { v: 'signed ≤ written', l: 'an over-subscribed placement is “signed down”: a 20% written line on a 125% subscribed slip signs at 16%' },
      { v: '24 months', l: 'exposure period of a 12-month risks-attaching treaty covering 12-month policies: the last policy starts on the last day and runs a full year' }
    ]
  },
  intro: {
    what: 'A reinsurance contract is sold in a short, intense negotiation and then administered for years. The selling part looks like a marketplace: a broker shows the cedent’s portfolio to many reinsurers, each takes a slice. The administering part looks like bookkeeping between companies: every quarter the cedent sends a statement saying “your share of premium is this, your share of claims is that, you owe us (or we owe you) the difference”. Which structures can be sold is covered in <a href="re-treaty-types.html">Treaty types</a>.',
    analogy: { icon: '🧾', title: 'A syndicated lease with a quarterly settlement', text: 'Think of ten investors who each own a slice of a rented building. An agent found them and fixed each slice. Every quarter the manager sends each investor a statement: your share of the rent, minus the agent’s fee, minus your share of the repairs. Nobody sends each invoice. Everybody trusts the statement and audits it now and then.' },
    steps: [
      { t: 'Submission', d: 'Before renewal the cedent, usually through a broker, sends its risk data: premium and loss history, exposure profiles, catastrophe model output, the proposed structure and wording.' },
      { t: 'Underwriting, pricing and quote', d: 'Reinsurers analyse the data and price the cover (see <a href="re-cat-pricing-capital.html">pricing</a>). Selected <b>lead</b> reinsurers quote terms. The cedent and broker pick “firm order” terms.' },
      { t: 'Placement and signing', d: 'The lead accepts a share; the <b>following market</b> takes shares on the lead’s terms. Each writes a <b>written line</b>. If the total exceeds 100% of the order, all lines are <b>signed down</b> proportionally to <b>signed lines</b>.' },
      { t: 'Bind and document', d: 'The <b>slip</b> (the summary of terms each reinsurer signs) binds the cover. The full <b>wording</b> follows. Later changes are <b>endorsements</b>.' },
      { t: 'Inception and accounts', d: 'From inception the cedent reports. Proportional: quarterly premium and claims <b>bordereaux</b> and a <b>statement of account</b>. Excess of loss: a <b>deposit premium</b> in instalments, individual loss advices, and a premium adjustment after year end.' },
      { t: 'Expiry, renewal and run-off', d: 'Most treaties run 12 months and are renegotiated. The expired year keeps receiving accounts and claims until the last loss is settled or the year is <b>commuted</b> (closed against a final payment). For liability business that can take decades.' }
    ],
    widget: 're-contract-lifecycle-intro',
    terms: [
      ['slip', 'The document summarising the terms that each reinsurer signs for its share. In the London market the standard form is the Market Reform Contract.'],
      ['written / signed line', 'Written: the share a reinsurer offers to take. Signed: the share it finally gets after signing down. Bookings use the signed line.'],
      ['bordereau', 'A listing sent by the cedent: one row per policy or risk (premium bordereau) or per claim (claims bordereau). Plural: bordereaux.'],
      ['statement of account', 'The periodic summary per treaty: premium, commission, paid claims, deposits, and the balance due to one side.'],
      ['underwriting year (UY)', 'The contract year in which the treaty incepted. All its premium and claims stay attached to it, whenever they arrive.'],
      ['EPI', 'Estimated premium income: the cedent’s forecast of the premium subject to the treaty. The basis for the reinsurer’s estimates before actual accounts arrive.'],
      ['deposit / M&D premium', 'Excess of loss: premium paid up front, adjusted later to rate × actual subject premium. “Minimum and deposit” means it is also the floor.'],
      ['commutation', 'An agreement to end all remaining obligations under a contract for a final payment.']
    ]
  },
  visual: {
    title: 'Quarterly statement of account for a quota share',
    caption: 'Set the ceded premium for the quarter and the paid claims as a percentage of it, then choose how commission is calculated. The statement nets everything to one balance and says who pays whom. With a sliding scale the commission falls as the loss ratio rises; with a profit commission the reinsurer hands back part of its profit. Real treaties compute both on annual figures including reserves; one quarter is used here to show the mechanics.'
  },
  gotchas: [
    { trap: 'Booking the written line', why: 'A reinsurer offers 20%; the placement is 125% subscribed and signs down to 16%. If the system keeps 20%, every premium, claim and reserve is 25% too high until someone notices at the first statement.', fix: 'Store written and signed line as separate fields with a status (INDICATED, WRITTEN, SIGNED). Technical bookings must use the signed line, and estimates made before signing must be re-run when it arrives.' },
    { trap: 'Risks attaching vs losses occurring', why: 'A policy starts 1 November 2025 and has a loss on 15 March 2026. On a <b>risks-attaching</b> treaty the loss belongs to the 2025 treaty (the policy attached in 2025). On a <b>losses-occurring</b> treaty it belongs to 2026 (the loss occurred in 2026). Different years can have different reinsurers, shares and retentions.', fix: 'Make the basis a mandatory attribute of the treaty section, and derive the contract year of each claim from it, using the policy inception date or the loss date. Never from the booking date.' },
    { trap: 'Underwriting year vs accident year vs calendar year', why: 'One claim payment made in 2027 can be underwriting year 2025 (treaty inception), accident year 2026 (date of loss) and calendar year 2027 (when it hit the ledger). Reports on different bases do not reconcile row by row.', fix: 'Stamp all three on every transaction. Reinsurance contracts and their triangles are usually tracked by underwriting year; financial statements are calendar year; many primary insurers reserve by accident year.' },
    { trap: 'Treating a deposit premium as final', why: 'An excess-of-loss premium is rate × the cedent’s actual subject premium (GNPI), known only after year end. The deposit is an advance. If actual premium grows 15%, an adjustment premium is due; if it shrinks, the minimum premium applies.', fix: 'Book deposit instalments as such, accrue the expected adjustment from the latest premium estimate, and create an adjustment task at expiry + reporting lag. Final premium = max(rate × actual GNPI, minimum).' },
    { trap: 'Provisional commission is not the final commission', why: 'With a sliding scale the cedent deducts a provisional rate (say 30%) in each account. The true rate depends on the final loss ratio of the year and is recalculated annually, often for several years as reserves develop.', fix: 'Store the scale as data (loss ratio bands and commission rates), accrue the expected adjustment from the current ultimate loss ratio, and post the difference between accrued and provisional. See <a href="re-reserving-claims.html">Claims & reserving</a> for where the ultimate comes from.' },
    { trap: 'Estimates and actuals double counted', why: 'Accounts arrive a quarter or more after the period. The reinsurer books estimates in the meantime. If the actual account is added without reversing the estimate for the same period, premium is counted twice.', fix: 'Tag each technical booking as ESTIMATE or ACTUAL with its accounting period. Receiving an actual for a period reverses the estimate for that period in the same transaction. Report “pipeline” (estimated, not yet reported) as its own line.' },
    { trap: 'Editing a contract in place', why: 'An endorsement changes the share from 1 July. If the treaty row is simply updated, accounts for the first half-year are recalculated with the new share and history changes under the auditors’ feet.', fix: 'Version contract terms with an effective date and a recorded-at timestamp. A booking stores the version it was calculated with.' }
  ],
  scenarios: [
    { title: 'A claim lands in the wrong treaty year', symptom: 'A 3m liability claim is booked to underwriting year 2026, which has a 2m retention. The 2025 treaty, with a 1m retention and a different panel, shows nothing. The recovery is 1m too low.', cause: 'The interface assigned the contract year from the date of loss. The treaty is on a risks-attaching basis: the policy incepted in November 2025, so the claim belongs to 2025.', fix: 'Store the basis per section. For risks attaching, require the original policy inception date on every claim row of the bordereau and reject rows without it. Re-run year assignment for open claims and post the transfer between years as correcting entries.', fixCode: `-- claims whose booked year contradicts the treaty basis
SELECT c.claim_id, c.uw_year AS booked,
       CASE s.basis WHEN 'RISKS_ATTACHING' THEN extract(year FROM c.policy_inception)
                    ELSE extract(year FROM c.loss_date) END AS expected
FROM claim c JOIN treaty_section s USING (section_id)
WHERE c.uw_year <> CASE s.basis WHEN 'RISKS_ATTACHING' THEN extract(year FROM c.policy_inception)
                                ELSE extract(year FROM c.loss_date) END;`, lang: 'sql' },
    { title: 'The same bordereau booked twice', symptom: 'Third-quarter premium on one treaty is exactly double the second quarter. The cedent’s statement and the ledger differ by one full quarter.', cause: 'The broker re-sent the Q3 bordereau with one corrected row. The loader treated the new file as a new period submission and added all rows again.', fix: 'Give every submission a natural key: treaty, section, accounting period, submission version. A resubmission <b>replaces</b> the earlier version: reverse the old rows and post the new ones, or post only the row-level difference. Reject a second file with the same key and the same content hash as a duplicate.' },
    { title: 'Millions of unallocated cash', symptom: 'The bank account shows receipts, but receivables per treaty are not cleared. Credit control chases cedents who say they have paid.', cause: 'A broker settles one net amount for many statements, across treaties, cedents and sometimes currencies, with a remittance advice in a PDF. The cash was booked to a suspense account because no single open item matched.', fix: 'Match in steps: exact reference, then combinations of open items of the same broker and currency that sum to the payment within a tolerance, then manual allocation with the remittance attached. Track the age of unallocated cash as a KPI. The <a href="bank-accounts-ledger.html">ledger and reconciliation</a> patterns from banking apply directly.' },
    { title: 'Late accounts blow up the quarter', symptom: 'In Q4 the result of a large quota share drops by several million. Nothing happened in Q4; the cedent delivered three overdue quarterly accounts at once.', cause: 'The estimates were based on last year’s EPI and loss ratio, while the cedent’s book had shrunk and its claims had worsened. No one compared the estimates with any newer information.', fix: 'Refresh EPI at least quarterly from the cedent or broker, monitor overdue accounts per treaty, and show estimated versus actual per period when accounts arrive. Large true-ups should be an alert to underwriters, not a surprise to finance.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Treaties run by calendar year. A policy incepts on 1 November 2025 and suffers a loss on 15 March 2026. Which treaty year takes the claim on each basis?', code: `import java.time.LocalDate;

public class Main {
    enum Basis { RISKS_ATTACHING, LOSSES_OCCURRING }

    static int treatyYear(Basis basis, LocalDate policyInception, LocalDate lossDate) {
        return switch (basis) {
            case RISKS_ATTACHING -> policyInception.getYear();
            case LOSSES_OCCURRING -> lossDate.getYear();
        };
    }

    public static void main(String[] a) {
        LocalDate inception = LocalDate.of(2025, 11, 1);
        LocalDate loss = LocalDate.of(2026, 3, 15);
        System.out.println("RAD=" + treatyYear(Basis.RISKS_ATTACHING, inception, loss)
                + " LOD=" + treatyYear(Basis.LOSSES_OCCURRING, inception, loss));
    }
}`, options: ['RAD=2026 LOD=2025', 'RAD=2025 LOD=2025', 'RAD=2025 LOD=2026', 'RAD=2026 LOD=2026'], answer: 2, run: true, expect: 'RAD=2025 LOD=2026', explain: '<b>Risks attaching</b> follows the policy: it attached in 2025, so every loss on it goes to the 2025 treaty, even one in October 2026. <b>Losses occurring</b> follows the date of loss: 2026. This is why a risks-attaching year stays exposed for up to 24 months.' },
    { kind: 'predict', q: 'Five reinsurers write lines of 30%, 25%, 20%, 25% and 25% on a placement. The order is 100%. What are the signed lines?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public class Main {
    public static void main(String[] a) {
        List<BigDecimal> written = List.of(bd("30"), bd("25"), bd("20"), bd("25"), bd("25"));
        BigDecimal order = bd("100");
        BigDecimal totalWritten = written.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        StringBuilder sb = new StringBuilder();
        BigDecimal total = BigDecimal.ZERO;
        for (BigDecimal w : written) {
            BigDecimal signed = w.multiply(order).divide(totalWritten, 2, RoundingMode.HALF_UP);
            total = total.add(signed);
            sb.append(signed).append(' ');
        }
        System.out.println(sb + "total=" + total);
    }

    static BigDecimal bd(String s) { return new BigDecimal(s); }
}`, options: ['30.00 25.00 20.00 25.00 0.00 total=100.00', '24.00 20.00 16.00 20.00 20.00 total=100.00', '25.00 20.00 15.00 20.00 20.00 total=100.00', '30.00 25.00 20.00 25.00 25.00 total=125.00'], answer: 1, run: true, expect: '24.00 20.00 16.00 20.00 20.00 total=100.00', explain: 'Written lines total 125%. Each is scaled by 100 ÷ 125 = 0.8: 30 → <b>24</b>, 25 → <b>20</b>, 20 → <b>16</b>. Signing down is proportional unless the slip says otherwise. With awkward numbers, rounding leaves a residual that must be allocated so the total is exactly 100%.' },
    { kind: 'predict', q: 'A sliding-scale commission: 35% if the loss ratio is 55% or lower, minus one point of commission for every point of loss ratio above 55%, with a minimum of 25%. What commission applies at loss ratios of 50%, 58% and 70%?', code: `import java.math.BigDecimal;

public class Main {
    static final BigDecimal MAX = new BigDecimal("35"), MIN = new BigDecimal("25");
    static final BigDecimal PIVOT = new BigDecimal("55");

    static BigDecimal commission(BigDecimal lossRatio) {
        return MAX.subtract(lossRatio.subtract(PIVOT)).max(MIN).min(MAX);
    }

    public static void main(String[] a) {
        System.out.println(commission(new BigDecimal("50")) + " "
                + commission(new BigDecimal("58")) + " "
                + commission(new BigDecimal("70")));
    }
}`, options: ['40 32 20', '35 32 25', '35 30 25', '30 32 25'], answer: 1, run: true, expect: '35 32 25', explain: 'At 50% the formula gives 40, capped at the maximum <b>35</b>. At 58%: 35 − 3 = <b>32</b>. At 70%: 35 − 15 = 20, floored at the minimum <b>25</b>. Between the bands the cedent bears part of its own loss experience through a lower commission; outside them the reinsurer carries it all.' },
    { kind: 'predict', q: 'An excess-of-loss treaty is priced at 2% of the cedent’s subject premium (GNPI). The minimum and deposit premium is 1 800 000. What adjustment premium is due if actual GNPI turns out to be 115m, and if it is 80m?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal minAndDeposit = new BigDecimal("1800000");
        StringBuilder sb = new StringBuilder();
        for (String s : new String[] {"115000000", "80000000"}) {
            BigDecimal gnpi = new BigDecimal(s);
            BigDecimal atRate = gnpi.multiply(BigDecimal.valueOf(2)).divide(BigDecimal.valueOf(100));
            BigDecimal finalPremium = atRate.max(minAndDeposit);
            sb.append(finalPremium.subtract(minAndDeposit)).append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}`, options: ['500000 -200000', '2300000 1600000', '500000 0', '0 0'], answer: 2, run: true, expect: '500000 0', explain: '2% × 115m = 2.3m, which is 0.5m more than the deposit: an adjustment premium of <b>500 000</b> is due. 2% × 80m = 1.6m is below the minimum, so the final premium stays 1.8m and the adjustment is <b>0</b>. The reinsurer does not refund below the minimum.' },
    { kind: 'concept', q: 'Profit commission is 20% of profit, where profit = premium − commission − incurred losses − reinsurer’s management expenses (5% of premium). Premium is 10m, commission 3m, losses 5.5m. How much profit commission is due?', options: ['300 000', '200 000', '100 000', 'Nothing'], answer: 1, explain: 'Management expenses are 5% × 10m = 0.5m. Profit = 10 − 3 − 5.5 − 0.5 = 1.0m. Profit commission = 20% × 1.0m = <b>200 000</b>. If the year had made a loss, that deficit is usually carried forward and deducted from the profit of later years before any commission is paid.' },
    { kind: 'concept', q: 'A reinsurer has not yet received the fourth-quarter account of a quota share when it closes its books. What does it do?', options: ['Books nothing until the account arrives', 'Books an estimate from the EPI and expected loss ratio, flagged as an estimate, and reverses it when the actual account arrives', 'Copies the third-quarter account', 'Asks the regulator for an extension'], answer: 1, explain: 'Accounts always lag. The reinsurer accrues premium, commission and losses from the estimated premium income and an earning pattern, and reports the not-yet-reported part as pipeline. When the real account comes in, the estimate for that period is reversed and the actual is booked; the difference is the true-up.' },
    { kind: 'concept', q: 'Which statement best separates technical from financial accounting in reinsurance?', options: ['Technical is for IT, financial is for accountants', 'Technical accounting records what is owed per contract (premium, commission, claims, reserves by treaty, section and underwriting year); financial accounting handles cash, settlement, open items and the general ledger', 'Technical accounting is only for excess-of-loss treaties', 'They are two names for the same ledger'], answer: 1, explain: 'A technical account creates a balance: “for Q3 the cedent owes us 550 000 on treaty X”. Financial accounting collects that balance, matches the cash to it, books exchange differences and feeds the general ledger. The reconciliation between the two is a daily control.' }
  ],
  interview: [
    { q: 'Walk me through a treaty from first contact to run-off.', a: '<p>Some months before renewal the cedent’s broker sends a <b>submission</b>: structure, wording, premium and loss history, exposure data. Reinsurers <b>underwrite and price</b>; leads <b>quote</b>. The broker gives a firm order and <b>places</b> shares with a lead and followers; lines are signed down if over-subscribed. The slip is signed: cover is <b>bound</b>. From <b>inception</b> the cedent reports premium and claims accounts and settles balances; large losses are advised individually. At <b>expiry</b> the treaty is renewed as a new underwriting year or lapses. The old year continues in <b>run-off</b> until all claims are paid or it is commuted.</p>', lvl: 'core' },
    { q: 'What are written and signed lines?', a: '<p>The written line is the share a reinsurer commits to. If the sum of written lines exceeds the order, they are reduced pro rata to signed lines that total exactly the order. Example: 125% written on a 100% order means each line is multiplied by 0.8, so 20% signs at 16%. All premium and claims are booked at the signed line. Reinsurers often “write to sign”: they offer more than they want, expecting to be signed down.</p>', fu: 'What if it is under-subscribed? The cedent keeps the unplaced share itself (a “shortfall”) or the broker returns to the market with better terms.', lvl: 'core' },
    { q: 'Risks attaching vs losses occurring: why does it matter?', a: '<p>It decides which contract year a claim belongs to. <b>Losses occurring during (LOD)</b>: losses that happen in the treaty period, whenever the policy started. Clean 12-month exposure; common for catastrophe excess of loss. <b>Risks attaching during (RAD)</b>: all losses on policies that start in the treaty period, whenever the loss happens. Exposure runs up to 24 months for annual policies; natural for proportional treaties because premium and losses of the same policies stay together. A third basis, <b>claims made</b>, uses the date the claim is made and is used in some liability lines.</p>', lvl: 'core' },
    { q: 'Underwriting year, accident year, calendar year?', a: '<ul><li><b>Underwriting year</b>: the year the contract (or policy) incepted. Premium and all its claims stay in that cohort.</li><li><b>Accident year</b>: the year the loss occurred, matched with premium earned in that year.</li><li><b>Calendar year</b>: everything booked in the financial year, including changes to old years.</li></ul><p>Reinsurers manage contracts and build triangles mostly by underwriting year, because the contract is the unit of profitability.</p>', lvl: 'core' },
    { q: 'What is on a quarterly statement of account for a quota share?', a: '<p>Per treaty, underwriting year and currency: ceded premium (credit to the reinsurer), ceding commission and brokerage (debits), paid claims (debit), sometimes a premium or loss reserve deposit retained or released with interest, and the resulting balance. Example: premium 2 500 000, commission 30% = 750 000, paid claims 1 200 000 → 550 000 due to the reinsurer. Outstanding loss reserves are advised alongside but are not part of the cash balance.</p>', lvl: 'core' },
    { q: 'How is excess-of-loss premium accounted for?', a: '<p>The price is a rate on the cedent’s subject premium (GNPI: gross net premium income). Because GNPI is known only afterwards, the cedent pays a <b>deposit premium</b> in instalments based on the estimate; with “minimum and deposit” it is also the floor. After expiry: final premium = max(rate × actual GNPI, minimum), and the difference to the deposit is the <b>adjustment premium</b>. Example: 2% rate, M&D 1.8m, actual GNPI 115m → 2.3m final, 0.5m adjustment. <a href="re-treaty-types.html">Reinstatement premiums</a> come on top after losses.</p>', lvl: 'core' },
    { q: 'Explain sliding-scale commission and profit commission.', a: '<p>Both make the cedent’s reward depend on results. <b>Sliding scale</b>: the commission rate moves inversely with the loss ratio between a minimum and a maximum, e.g. 35% at 55% loss ratio or better, one point less per point of loss ratio, minimum 25%. A provisional rate is deducted in the accounts and adjusted annually. <b>Profit commission</b>: a share (e.g. 20%) of the reinsurer’s profit on the treaty, defined as premium − commission − incurred losses − a management expense allowance, usually with losses carried forward from bad years.</p>', fu: 'Why is this hard in systems? The result depends on incurred losses, which keep changing for years, so the commission must be re-estimated at every close and the adjustment posted to the right underwriting year.', lvl: 'deep' },
    { q: 'What are premium and loss reserve deposits and portfolio transfers?', a: '<p><b>Deposits</b>: the cedent withholds part of the ceded premium (for unearned premium) or an amount equal to outstanding losses as security, and releases it later, normally with interest. This matters where local rules give no credit for reinsurance without collateral. <b>Portfolio transfers</b>: on a “clean-cut” proportional treaty the year is closed after 12 months. The outgoing reinsurers pay over the unearned premium and outstanding loss reserves (premium and loss portfolio withdrawal), and the next year’s reinsurers receive them as a portfolio entry and take over the liabilities. Without clean cut, each year runs off to natural expiry.</p>', lvl: 'deep' },
    { q: 'What is a cash call?', a: '<p>Under a proportional treaty, claims are normally settled through the periodic account. If a single loss exceeds an agreed amount (the cash-loss limit), the cedent may ask for immediate payment of the reinsurers’ share instead of waiting for the quarter end. In the system it is a claim payment settled outside the statement, which must then appear in the next statement as already paid, or it is paid twice.</p>', lvl: 'core' },
    { q: 'How would you model reinsurance contracts in a database?', a: '<p><b>Programme</b> (the cedent’s structure for a year) → <b>treaty</b> (one contract: type, period, basis, currency) → <b>section or layer</b> (class of business, territory, limit and retention, commission terms) → <b>share</b> (party, role, written and signed line). Terms are <b>versioned</b> with effective dates for endorsements. Parties (cedent, broker, reinsurer legal entities) live in a party master. Technical bookings reference section, underwriting year, accounting period, entry type, currency and the estimate/actual flag. The renewal link (expiring contract → renewed contract) is its own relation.</p>', lvl: 'deep' },
    { q: 'Where do reinsurance administration systems struggle in practice?', a: '<ul><li><b>Unstructured wordings</b>: the terms that drive calculations sit in documents. Extracting them into structured fields is manual or needs careful review of automated extraction.</li><li><b>Bordereaux in spreadsheets</b>: every cedent has its own layout, codes and quality. Mapping and validation is most of the work.</li><li><b>Data lag and quality</b>: missing loss dates, wrong currencies, aggregated rows.</li><li><b>Cash matching</b>: net settlements through brokers against many open items.</li><li><b>Retroactive change</b>: endorsements and resubmissions that alter past periods.</li></ul><p>Industry standards such as ACORD’s reinsurance messages (technical account, financial account, claim movement) exist, but adoption is uneven. Pipelines and controls are described in <a href="re-data-automation.html">Data standards, documents & automation</a>.</p>', fu: 'Where can an AI agent help? Proposing column mappings for a new bordereau layout and extracting terms from a wording, both with a human approval step and a stored audit trail of what was proposed and accepted.', lvl: 'deep' },
    { q: 'What role does the broker play in accounting?', a: '<p>Beyond placement, brokers often collect and distribute money: the cedent pays or receives one balance, and the broker splits it across the panel by signed line, after deducting <b>brokerage</b> (its commission, paid by the reinsurer out of premium; often around 10% on excess-of-loss business and lower on proportional, as stated in the slip). For the reinsurer the broker is then the debtor of record for cash while the cedent is the contractual counterparty, so both are needed on each open item. Sanctions and credit checks apply to all of them (see <a href="sanc-screening.html">screening</a>).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Programme → treaty → section → share (Postgres)', lang: 'sql', code: `CREATE TABLE treaty (
  treaty_id      bigint PRIMARY KEY,
  programme_id   bigint NOT NULL,
  cedent_id      bigint NOT NULL REFERENCES party,
  broker_id      bigint REFERENCES party,
  treaty_type    text NOT NULL CHECK (treaty_type IN ('QUOTA_SHARE','SURPLUS','XOL_RISK','XOL_CAT','STOP_LOSS')),
  uw_year        int  NOT NULL,
  period_start   date NOT NULL,
  period_end     date NOT NULL,
  status         text NOT NULL,
  renewed_from   bigint REFERENCES treaty          -- link to the expiring contract
);

CREATE TABLE treaty_section (
  section_id     bigint PRIMARY KEY,
  treaty_id      bigint NOT NULL REFERENCES treaty,
  version_no     int  NOT NULL,                    -- endorsements create new versions
  effective_from date NOT NULL,
  basis          text NOT NULL CHECK (basis IN ('RISKS_ATTACHING','LOSSES_OCCURRING','CLAIMS_MADE')),
  class_of_business text NOT NULL,
  currency       char(3) NOT NULL,
  retention      numeric(18,2),
  limit_amount   numeric(18,2),
  cession_pct    numeric(7,4),
  commission_pct numeric(7,4),
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (treaty_id, class_of_business, version_no)
);

CREATE TABLE treaty_share (
  section_id     bigint NOT NULL REFERENCES treaty_section,
  reinsurer_id   bigint NOT NULL REFERENCES party,
  is_lead        boolean NOT NULL DEFAULT false,
  written_line   numeric(9,6) NOT NULL,
  signed_line    numeric(9,6),                     -- null until signing
  PRIMARY KEY (section_id, reinsurer_id),
  CHECK (signed_line IS NULL OR signed_line <= written_line)
);

-- Control: signed lines of a placed section must total exactly 100% of the order.
SELECT section_id, sum(signed_line) AS total
FROM treaty_share GROUP BY section_id
HAVING sum(signed_line) <> 1;`, note: 'Signed line is nullable on purpose: before signing, estimates use the written line and are flagged.' },
    { title: 'Contract status as a state machine (Java 21)', lang: 'java', code: `import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

enum ContractStatus {
    SUBMISSION, QUOTED, DECLINED, NOT_TAKEN_UP, BOUND, IN_FORCE, EXPIRED, RUN_OFF, COMMUTED, CANCELLED;

    private static final Map<ContractStatus, Set<ContractStatus>> NEXT = Map.of(
        SUBMISSION, EnumSet.of(QUOTED, DECLINED),
        QUOTED,     EnumSet.of(BOUND, NOT_TAKEN_UP, DECLINED),   // NTU: quote not accepted
        BOUND,      EnumSet.of(IN_FORCE, CANCELLED),
        IN_FORCE,   EnumSet.of(EXPIRED, CANCELLED),
        EXPIRED,    EnumSet.of(RUN_OFF, COMMUTED),
        CANCELLED,  EnumSet.of(RUN_OFF, COMMUTED),               // losses before cancellation remain
        RUN_OFF,    EnumSet.of(COMMUTED));

    boolean canMoveTo(ContractStatus target) {
        return NEXT.getOrDefault(this, Set.of()).contains(target);
    }

    /** Technical bookings are allowed while any liability can still exist. */
    boolean acceptsAccounts() {
        return switch (this) {
            case BOUND, IN_FORCE, EXPIRED, CANCELLED, RUN_OFF -> true;
            case SUBMISSION, QUOTED, DECLINED, NOT_TAKEN_UP, COMMUTED -> false;
        };
    }
}

record StatusChange(long treatyId, ContractStatus from, ContractStatus to, String user, java.time.Instant at) {
    StatusChange {
        if (!from.canMoveTo(to))
            throw new IllegalStateException(from + " -> " + to + " is not allowed");
    }
}`, note: 'An expired treaty is not a closed treaty: it accepts accounts and claims until it is commuted.' },
    { title: 'Technical balances vs cash received (Postgres)', lang: 'sql', code: `-- technical_entry(entry_id, section_id, uw_year, acct_period, entry_type, basis_flag, currency, amount)
--   amount > 0 = due to us (premium), amount < 0 = due from us (commission, claims)
-- cash_allocation(cash_id, section_id, uw_year, acct_period, currency, amount)   matched cash

WITH balance AS (
  SELECT section_id, uw_year, acct_period, currency,
         sum(amount) AS technical_balance
  FROM technical_entry
  WHERE basis_flag = 'ACTUAL'                       -- estimates are never settled
  GROUP BY section_id, uw_year, acct_period, currency
),
settled AS (
  SELECT section_id, uw_year, acct_period, currency, sum(amount) AS cash
  FROM cash_allocation
  GROUP BY section_id, uw_year, acct_period, currency
)
SELECT b.*, coalesce(s.cash, 0) AS cash,
       b.technical_balance - coalesce(s.cash, 0) AS open_amount,
       current_date - (b.acct_period + interval '90 days')::date AS days_overdue
FROM balance b
LEFT JOIN settled s USING (section_id, uw_year, acct_period, currency)
WHERE b.technical_balance <> coalesce(s.cash, 0)
ORDER BY days_overdue DESC;`, note: 'acct_period is the period end date. Open items by age are the working list of credit control.' }
  ]
});
