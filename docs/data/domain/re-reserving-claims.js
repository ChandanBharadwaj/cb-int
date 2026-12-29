IA.register({
  track: 'domain',
  slug: 're-reserving-claims',
  title: 'Claims & reserving',
  tagline: 'An insurer sells its product before it knows what the product costs. <b>Reserving</b> is the estimate of what is still to be paid for losses that have already happened, including those nobody has reported yet. The main tool is the <b>loss development triangle</b>.',
  tldr: {
    problem: 'Claims take years to be reported and paid. Looking only at paid amounts, a new year always looks profitable. Looking only at known claims, it still looks too good. Systems that overwrite claim amounts instead of keeping their history cannot rebuild the triangles the actuaries need, or explain why last quarter’s number changed.',
    model: '<b>Ultimate loss = paid + case reserves + IBNR.</b> Paid and case reserves come from the claims system; <b>IBNR</b> (incurred but not reported) is an actuarial estimate. A triangle shows how each year’s losses grew with age. <b>Chain ladder</b> projects young years with the growth factors of old years. <b>Bornhuetter-Ferguson</b> blends that projection with a prior expected loss ratio, trusting the data more as the year matures.',
    hook: '“Paid is a fact. Case reserves are an opinion. IBNR is a model. Ultimate is the sum, and it is the only number that matters for profitability.”',
    facts: [
      { v: 'ultimate = paid + case + IBNR', l: 'the reserving identity; incurred (reported) = paid + case reserves' },
      { v: 'IBNR = IBNYR + IBNER', l: 'claims not yet reported at all, plus known claims that are not yet reserved enough' },
      { v: '1 − 1/CDF', l: 'share of ultimate losses still to emerge, the weight Bornhuetter-Ferguson gives to the prior expectation' }
    ]
  },
  intro: {
    what: 'A storm claim is known within days and paid within months. An asbestos claim can surface 30 years after the worker breathed the dust. In both cases the loss <b>happened</b> in the policy year, and the insurer must set money aside in that year’s accounts. The money set aside for future payments on past events is the <b>reserve</b>. If it is too low, today’s profit is overstated and tomorrow’s management pays for it. The premium side of the same accounts is explained in <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>.',
    analogy: { icon: '🧊', title: 'An iceberg that slowly surfaces', text: 'At the end of the year you see the tip: claims already paid, and reported claims with a handler’s estimate. Under the water sits the rest: claims not yet reported, and reported claims that will cost more than anyone thinks. Each year more ice surfaces. Reserving means estimating the size of the whole iceberg from how earlier icebergs surfaced.' },
    steps: [
      { t: 'A loss occurs and is reported', d: 'The policyholder notifies the insurer. For a reinsured claim the cedent then notifies the reinsurer: on a bordereau for proportional treaties, or by an individual <b>loss advice</b> for excess of loss, typically once the claim reaches a stated share of the retention.' },
      { t: 'A case reserve is set', d: 'The claims handler estimates the remaining cost of this claim: the <b>case reserve</b> or outstanding. It is revised as facts arrive. <b>Incurred</b> = paid + outstanding.' },
      { t: 'Payments are made', d: 'Each payment reduces the outstanding and increases paid. Money later recovered from selling damaged goods (<b>salvage</b>) or from a liable third party (<b>subrogation</b>) reduces the loss, and the reinsurer gets its share of that too.' },
      { t: 'Actuaries add IBNR', d: 'On top of known claims comes <b>IBNR</b>: <b>pure IBNR</b> for losses that have happened but are not reported yet, and <b>IBNER</b> (incurred but not enough reported) for future increases on known claims.' },
      { t: 'The triangle shows the pattern', d: 'Rows are origin years (accident or underwriting year), columns are ages. Each cell is the cumulative paid or incurred loss at that age. Old years are complete rows; the newest year has one number.' },
      { t: 'Estimates are revised every quarter', d: 'As a new diagonal of data arrives, ultimates move. An increase for an old year is <b>reserve strengthening</b> and costs profit today; a decrease is a <b>release</b> and adds profit today.' }
    ],
    widget: 're-reserving-claims-intro',
    terms: [
      ['case reserve / outstanding', 'The claims handler’s estimate of what remains to be paid on one known claim.'],
      ['IBNR', 'Incurred but not reported: the actuarial reserve on top of case reserves. In common use it includes IBNER.'],
      ['ultimate loss', 'The final total cost of all claims of an origin year once everything is settled. Always an estimate until then.'],
      ['development factor', 'Also age-to-age or link ratio: cumulative loss at age n+1 ÷ cumulative loss at age n.'],
      ['CDF', 'Cumulative development factor: the product of all remaining age-to-age factors, from the current age to ultimate.'],
      ['tail factor', 'Development expected beyond the last column of the triangle. Judgement, not data.'],
      ['ACR', 'Additional case reserve: set by a reinsurer on top of the cedent’s reserve when it believes the cedent’s estimate is too low.'],
      ['prior-year development', 'The change this year in the ultimate of earlier years. Favourable = release, adverse = strengthening.']
    ]
  },
  visual: {
    title: 'A 4 × 4 triangle and the chain ladder, live',
    caption: 'The white cells are observed cumulative incurred losses; edit any of them. The widget computes the volume-weighted development factor for each age, fills the grey lower triangle and shows ultimate and IBNR per year. Raise the single number of the youngest year by 100 and see how much the IBNR moves: young years are highly leveraged. Then add a tail factor for development beyond 48 months.'
  },
  gotchas: [
    { trap: 'Overwriting the case reserve', why: 'A claim record with one <code>outstanding</code> column that is updated in place cannot tell what the reserve was at last year end. Triangles, audits and the reinsurer’s recoveries all need the value <b>as at</b> past dates.', code: `-- wrong: history is gone
UPDATE claim SET outstanding = 250000 WHERE claim_id = 42;

-- right: an append-only movement, the balance is the sum
INSERT INTO claim_movement (claim_id, movement_type, amount, accounting_date)
VALUES (42, 'RESERVE_CHANGE', 100000, DATE '2026-03-31');`, lang: 'sql', fix: 'Store signed movements (payment, reserve change, recovery) with an accounting date and a recorded-at timestamp. Balances and triangles are sums over movements up to a date.' },
    { trap: 'Triangles rebuilt from today’s data', why: 'If corrections are applied to old periods in place, last quarter’s triangle cannot be reproduced. The actuary’s factors change with no explanation and the audit trail breaks.', fix: 'Bitemporal data: the period a movement belongs to and the time it was recorded. A triangle “as at 31 December” filters on recorded time, so it returns the same numbers forever. Store the snapshot id with every reserving run.' },
    { trap: 'Mixing paid and incurred, or gross and net, in one triangle', why: 'Paid triangles develop slowly and are immune to reserve changes; incurred triangles develop faster and depend on case reserving practice. Their factors differ. The same holds for gross versus net of reinsurance.', fix: 'Carry the measure and the basis as dimensions and build one triangle per combination. Compare paid and incurred projections: a growing gap means the case reserving practice has changed.' },
    { trap: 'Trusting chain ladder for the youngest year', why: 'The newest year has one small number multiplied by the largest factor. In the example, 1 300 × 1.89 = 2 457. One large claim of 300 in that first number adds 567 to the ultimate.', fix: 'Use Bornhuetter-Ferguson or the expected loss ratio for immature years, remove large and catastrophe losses and reserve them individually, and move to chain ladder as the year matures.' },
    { trap: 'Assuming IBNR cannot be negative', why: 'If handlers set cautious case reserves that later settle for less, incurred develops <b>downward</b> and factors fall below 1. IBNER is then negative. Code that clamps IBNR at zero hides a real release.', fix: 'Allow negative development and negative IBNR per cell. Validate the plausibility of totals instead, and flag factors below 1 for review.' },
    { trap: 'Triangles in mixed currencies or mixed FX rates', why: 'Converting each diagonal at that year’s exchange rate bakes currency movements into the development factors. A strengthening dollar then looks like deteriorating claims.', fix: 'Build triangles in original currency, or convert every cell at one fixed rate, project, and translate the result at the closing rate.' },
    { trap: 'Reading reporting changes as claims trends', why: 'A cedent that switches from quarterly to monthly bordereaux, or clears a backlog, pushes losses into an earlier diagonal. The triangle shows a jump that is purely administrative.', fix: 'Keep the date of loss, the date the cedent booked the claim and the date you received it as separate fields. Monitor the reporting lag per cedent and adjust or exclude the affected diagonal.' }
  ],
  scenarios: [
    { title: 'Last quarter’s reserve cannot be reproduced', symptom: 'The auditor asks to regenerate the triangle behind the year-end IBNR. The query returns different numbers from the ones in the actuarial report. The difference is small but unexplained.', cause: 'Late corrections from two cedents were booked into the original accounting periods by updating rows. The triangle query read current data and had no notion of “what we knew then”.', fix: 'Make movements append-only with <code>recorded_at</code>. Corrections are new rows (a reversal and a re-post) that keep the original accounting period. Every reserving run stores its as-at timestamp and query version. The difference between two snapshots is then itself a report: “what changed in prior periods”.', fixCode: `SELECT uw_year, sum(amount) AS incurred_as_known_at_year_end
FROM claim_movement
WHERE accounting_date <= DATE '2025-12-31'
  AND recorded_at     <  TIMESTAMPTZ '2026-01-15 00:00+00'   -- close cut-off
GROUP BY uw_year;`, lang: 'sql' },
    { title: 'One large claim inflates the IBNR', symptom: 'After the Q1 load the IBNR of the newest underwriting year rises from 1.16m to 1.42m and its ultimate by 0.57m. The actuaries did not change any assumption.', cause: 'A single 300 000 claim was reported early in the year’s first development period. The automated chain ladder multiplied it by the cumulative factor of 1.89 as if it were normal early development: 0.3m reported became 0.57m of ultimate, so 0.27m of extra IBNR for a claim that is already known in full.', fix: 'Separate large losses (above a threshold) and catastrophe events before building the attritional triangle; reserve them case by case. Use Bornhuetter-Ferguson for the first development periods. Add a control that lists the claims contributing most to the movement of each diagonal.' },
    { title: 'Old liability years need strengthening, again', symptom: 'For the third year running the ultimates of liability underwriting years that are 8 to 12 years old increase. Each time the current year’s profit pays for it.', cause: 'The development pattern is getting longer. Court awards and legal costs have risen faster than general inflation (often called <b>social inflation</b>), so open claims settle for more than their case reserves, and factors taken from older, faster years are too low.', fix: 'Review the tail: fit factors on recent diagonals only, add an explicit inflation assumption, and compare with market benchmarks. In the system, keep claim-level data (open or closed status, legal representation, jurisdiction) so that such trends can be seen early, not only in aggregate triangles.' },
    { title: 'Cedent bordereau arrives with claims aggregated', symptom: 'The reinsurer’s incurred for a quota share jumps and then falls back the following quarter. Claim counts drop to 1 per line of business.', cause: 'The cedent sent a summary bordereau (one row per class) instead of claim-level rows. The loader replaced 400 open claims with 3 summary records; next quarter the detailed file came back and the summary rows stayed open.', fix: 'Validate each submission against the previous one: claim count, sum of incurred, and the set of claim references. Reject or quarantine files where known open claims disappear without a closing movement. Never mix summary and detail rows in one dataset; keep a granularity flag per submission.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Cumulative incurred losses for four accident years. The program computes volume-weighted development factors and projects the youngest year (1 300 at age 1) to ultimate. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        long[][] tri = {
            {1000, 1500, 1800, 1890},
            {1100, 1650, 1980},
            {1200, 1800},
            {1300}
        };
        int n = tri.length;
        BigDecimal[] f = new BigDecimal[n - 1];
        for (int d = 0; d < n - 1; d++) {
            long next = 0, cur = 0;
            for (int y = 0; y < n - 1 - d; y++) {      // only years that have both ages
                next += tri[y][d + 1];
                cur += tri[y][d];
            }
            f[d] = BigDecimal.valueOf(next).divide(BigDecimal.valueOf(cur), 4, RoundingMode.HALF_UP);
        }
        BigDecimal latest = BigDecimal.valueOf(tri[n - 1][0]);
        BigDecimal ultimate = latest;
        for (BigDecimal x : f) ultimate = ultimate.multiply(x);
        ultimate = ultimate.setScale(0, RoundingMode.HALF_UP);
        System.out.println(f[0] + " " + f[1] + " " + f[2]
                + " ult=" + ultimate + " ibnr=" + ultimate.subtract(latest));
    }
}`, options: ['1.5000 1.2000 1.0500 ult=1890 ibnr=590', '1.5000 1.2000 1.0500 ult=2457 ibnr=1157', '1.5000 1.2000 1.0500 ult=1950 ibnr=650', '1.3846 1.2000 1.0500 ult=2268 ibnr=968'], answer: 1, run: true, expect: '1.5000 1.2000 1.0500 ult=2457 ibnr=1157', explain: 'Age 1→2: (1500 + 1650 + 1800) ÷ (1000 + 1100 + 1200) = 4950 ÷ 3300 = <b>1.5</b>. Age 2→3: 3780 ÷ 3150 = <b>1.2</b>. Age 3→4: 1890 ÷ 1800 = <b>1.05</b>. The cumulative factor is 1.5 × 1.2 × 1.05 = 1.89, so 1 300 × 1.89 = <b>2 457</b> and IBNR = 2 457 − 1 300 = <b>1 157</b>.' },
    { kind: 'predict', q: 'Bornhuetter-Ferguson for the same young year: premium 3 500, expected loss ratio 65%, cumulative development factor 1.89, reported losses 1 300. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal premium = new BigDecimal("3500");
        BigDecimal expectedLossRatio = new BigDecimal("0.65");
        BigDecimal cdf = new BigDecimal("1.89");
        BigDecimal reported = new BigDecimal("1300");

        BigDecimal expectedUltimate = premium.multiply(expectedLossRatio);
        BigDecimal unreportedShare = BigDecimal.ONE
                .subtract(BigDecimal.ONE.divide(cdf, 6, RoundingMode.HALF_UP));
        BigDecimal ibnr = expectedUltimate.multiply(unreportedShare).setScale(0, RoundingMode.HALF_UP);
        System.out.println("ibnr=" + ibnr + " ultimate=" + reported.add(ibnr));
    }
}`, options: ['ibnr=1157 ultimate=2457', 'ibnr=975 ultimate=2275', 'ibnr=1071 ultimate=2371', 'ibnr=1204 ultimate=2504'], answer: 2, run: true, expect: 'ibnr=1071 ultimate=2371', explain: 'Expected ultimate = 3 500 × 65% = 2 275. Share still to come = 1 − 1/1.89 = 47.09%. BF IBNR = 2 275 × 0.4709 = <b>1 071</b>; ultimate = 1 300 + 1 071 = <b>2 371</b>. That sits between the pure expectation (2 275) and chain ladder (2 457): reported losses count as they are, and the prior only fills the unreported part.' },
    { kind: 'predict', q: 'Reserves for prior years were 500 at the start of the year. During the year 120 was paid on those years, and the closing reserve for them is 350. What prior-year development does the P&L show?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal openingReserve = new BigDecimal("500");
        BigDecimal paidInYear = new BigDecimal("120");
        BigDecimal closingReserve = new BigDecimal("350");
        // incurred in the calendar year for prior years = paid + change in reserve
        BigDecimal development = paidInYear.add(closingReserve).subtract(openingReserve);
        String kind = development.signum() < 0 ? "release" : development.signum() > 0 ? "strengthening" : "flat";
        System.out.println(development + " " + kind);
    }
}`, options: ['-150 release', '120 strengthening', '-30 release', '30 strengthening'], answer: 2, run: true, expect: '-30 release', explain: 'The opening reserve of 500 had to cover the 120 paid and the 350 still expected: 470 in total. The estimate of the ultimate for prior years fell by <b>30</b>. That is favourable development, a <b>release</b>, and it increases this calendar year’s profit even though it concerns old years.' },
    { kind: 'concept', q: 'A claim was reported two years ago and has a case reserve of 200 000. The actuary expects such claims to settle for 30% more on average. Which reserve holds the extra 60 000?', options: ['Pure IBNR (IBNYR)', 'IBNER', 'The unearned premium reserve', 'Paid losses'], answer: 1, explain: 'The claim is known, so it is not “not yet reported”. The expected future increase on reported claims is <b>IBNER</b>: incurred but not enough reported. Bulk IBNR in most reports is the sum of IBNER and pure IBNR.' },
    { kind: 'concept', q: 'An excess-of-loss layer attaches at 1.0m. A claim currently valued at 1.2m is expected to cost 10% more because of claims inflation. By how much does the loss to the layer grow?', options: ['10%', '20%', '60%', '0%'], answer: 2, explain: 'The claim grows from 1.2m to 1.32m. The layer’s share grows from 0.2m to 0.32m: <b>+60%</b>. The retention is fixed, so all of the inflation lands in the excess layer. This leverage is one reason excess-of-loss reserves are more volatile than the underlying claims.' },
    { kind: 'concept', q: 'For which year would an actuary most prefer Bornhuetter-Ferguson over chain ladder?', options: ['A 10-year-old property year that is 99% paid', 'The latest liability underwriting year with very little reported so far', 'Any year with stable development', 'A year that is fully settled'], answer: 1, explain: 'With little reported, chain ladder multiplies a small, noisy number by a large factor. BF anchors the unreported part to an expected loss ratio and lets the data take over as the year matures. For old, mature years the two methods converge.' },
    { kind: 'concept', q: 'Why is reserving harder for a reinsurer than for the insurers it covers?', options: ['Reinsurers use different mathematics', 'Longer reporting lag, aggregated and inconsistent data from many cedents, and leveraged excess layers', 'Reinsurers are not allowed to hold IBNR', 'Reinsurance claims are always paid immediately'], answer: 1, explain: 'A claim must first be reported to the cedent, reserved above a reporting threshold, and then passed on, often quarterly and in summary form. Cedents reserve differently, treaties change each year, and excess layers magnify small changes in the underlying claims.' }
  ],
  interview: [
    { q: 'Walk me through a claim from the reinsurer’s point of view.', a: '<p>The loss occurs and is reported to the cedent, which sets a case reserve and pays. <b>Proportional treaty</b>: the claim appears on the periodic claims bordereau and is settled in the statement of account; large ones may come as a cash call. <b>Excess of loss</b>: when the claim reaches the reporting threshold in the wording, the cedent sends a <b>loss advice</b> with facts and reserve; the reinsurer books its share of the layer loss, possibly adds an additional case reserve, later receives a <b>proof of loss</b> and pays. Updates, recoveries (salvage, subrogation) and reinstatement premiums follow until the claim is closed. See <a href="re-contract-lifecycle.html">technical accounting</a> for the statement side.</p>', lvl: 'core' },
    { q: 'Define paid, case reserve, incurred, IBNR, IBNER and ultimate.', a: '<ul><li><b>Paid</b>: cash paid to date.</li><li><b>Case reserve</b> (outstanding): estimate of remaining payments on a known claim.</li><li><b>Incurred</b> (reported): paid + case reserves.</li><li><b>Pure IBNR</b>: losses that have occurred but are not yet reported.</li><li><b>IBNER</b>: expected further development on known claims.</li><li><b>Ultimate</b>: paid + case + IBNR, the final cost of the year.</li></ul><p>Total reserve on the balance sheet = case reserves + IBNR.</p>', lvl: 'core' },
    { q: 'What is a loss development triangle?', a: '<p>A table with origin periods as rows (accident or underwriting years) and development ages as columns. Each cell is the loss for that origin year as known at that age, usually cumulative. Year 2022 has four columns of history by the end of 2025, year 2025 has one: hence the triangle shape. Each diagonal is one calendar year of new information. It exists for paid, incurred and claim counts, gross and net.</p>', fu: 'Cumulative or incremental? Stored incremental (movements), reported cumulative. Chain ladder works on cumulative values; incremental views show calendar-year effects such as inflation.', lvl: 'core' },
    { q: 'Explain the chain-ladder method with numbers.', a: '<p>Triangle rows: 1000, 1500, 1800, 1890 / 1100, 1650, 1980 / 1200, 1800 / 1300. Age-to-age factors, volume weighted: 4950 ÷ 3300 = 1.5; 3780 ÷ 3150 = 1.2; 1890 ÷ 1800 = 1.05. Project each year with the remaining factors: 1980 × 1.05 = 2079; 1800 × 1.2 × 1.05 = 2268; 1300 × 1.89 = 2457. IBNR = ultimate − latest: 0, 99, 468, 1157, in total 1724. A tail factor is added if development continues beyond the last column.</p>', fu: 'What is the key assumption? That future development of young years will follow the pattern of past years. It breaks when claims handling, mix of business, inflation or reinsurance structure changes.', lvl: 'core' },
    { q: 'What is the expected loss ratio method?', a: '<p>Ultimate = premium × expected loss ratio, where the ratio comes from pricing, the business plan or market benchmarks. It ignores the year’s own claims, so it is used when there is no credible data yet: a new line, a new treaty, the first months of a year. IBNR = expected ultimate − reported. Its weakness is obvious: if the pricing was wrong, the reserve is wrong and does not react.</p>', lvl: 'core' },
    { q: 'What is Bornhuetter-Ferguson and why is it called a credibility blend?', a: '<p>BF ultimate = reported + expected ultimate × (1 − 1/CDF). The IBNR is taken from the <b>prior</b> expectation, but only for the share of losses not yet reported. Rewritten: BF = Z × chain-ladder ultimate + (1 − Z) × expected ultimate, with Z = 1/CDF, the share already reported. Example: reported 1300, CDF 1.89 (Z = 52.9%), expected 2275: BF = 1300 + 2275 × 0.4709 = 2371, between 2275 and 2457. As the year matures Z → 1 and BF converges to chain ladder.</p>', lvl: 'deep' },
    { q: 'Short-tail vs long-tail: why do casualty reserves move for decades?', a: '<p>Property losses are visible and quickly valued: most is paid within two years. Liability losses depend on late discovery (disease, defective products), on litigation that takes years, and on awards set by courts in the money and the legal climate of the settlement year. Reserves for old years therefore react to medical and wage inflation, to new legal theories and to <b>social inflation</b> (rising litigation and award levels). A small change in the tail factor moves many underwriting years at once.</p>', lvl: 'core' },
    { q: 'What happens in the P&L when reserves are strengthened or released?', a: '<p>Reserve changes for prior years flow through the current calendar year’s result as <b>prior-year development</b>. Strengthening (ultimate up) is a loss today; a release (ultimate down) is a profit today. Calendar-year loss ratio = current accident-year loss ratio ± prior-year development. Analysts therefore look at the accident-year combined ratio excluding catastrophes and prior-year development to judge current pricing, and at the history of releases to judge reserving prudence.</p>', lvl: 'core' },
    { q: 'What makes the reinsurer’s reserving data problem special?', a: '<ul><li><b>Lag</b>: the reinsurer learns of losses a quarter or more after the cedent.</li><li><b>Aggregation</b>: proportional accounts often arrive as totals per treaty and period, not per claim.</li><li><b>Heterogeneity</b>: each cedent has its own reserving strength and reporting habits; treaty terms change every year.</li><li><b>Leverage</b>: for excess layers small changes in ground-up claims cause large changes in layer losses, and many layer triangles are sparse.</li></ul><p>So reinsurers lean more on pricing loss ratios, exposure information and benchmark patterns, and they set additional case reserves on individual large losses.</p>', lvl: 'deep' },
    { q: 'How would you design the claims data so that triangles are reproducible?', a: '<p>An append-only <b>movement</b> table: claim, treaty, underwriting year, movement type, signed amount, currency, <b>accounting date</b> (the period it belongs to) and <b>recorded-at</b> (when the system learned it). That is bitemporal. A triangle is a GROUP BY on origin year and development age over movements, with a window sum for cumulative values, filtered by recorded-at ≤ the as-at cut-off. Persist each reserving run with its cut-off, parameters and results. Corrections are new movements, never updates.</p>', fu: 'Performance? Pre-aggregate movements into a monthly fact table per treaty and year; the triangle query then scans thousands of rows, not millions. Rebuild the aggregate from movements when in doubt.', lvl: 'deep' },
    { q: 'How does IFRS 17 change the picture, at a high level?', a: '<p>For periods beginning on or after 1 January 2023, IFRS 17 measures the liability for incurred claims as the <b>present value</b> of expected future payments plus an explicit <b>risk adjustment</b> for non-financial risk. So reserves are discounted (which needs payment patterns, not only ultimates, and creates an interest unwind) and the margin for uncertainty is disclosed instead of hidden in prudent estimates. The actuarial best estimate from triangles is still the starting point. Details depend on the measurement model and should be checked against the standard for a concrete case. More in <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Movements and the triangle query (Postgres)', lang: 'sql', code: `CREATE TABLE claim_movement (
  movement_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  claim_id        bigint NOT NULL,
  treaty_id       bigint NOT NULL,
  uw_year         int    NOT NULL,
  movement_type   text   NOT NULL CHECK (movement_type IN ('PAYMENT','RESERVE_CHANGE','RECOVERY')),
  amount          numeric(18,2) NOT NULL,     -- signed delta in original currency
  currency        char(3) NOT NULL,
  accounting_date date   NOT NULL,            -- the period this movement belongs to
  recorded_at     timestamptz NOT NULL DEFAULT now(),   -- when we learned it
  source_ref      text   NOT NULL,            -- bordereau id + row: idempotency key
  UNIQUE (source_ref)
);

-- Cumulative incurred triangle by underwriting year, as known at a cut-off.
WITH incr AS (
  SELECT uw_year,
         extract(year FROM accounting_date)::int - uw_year + 1 AS dev_year,
         sum(amount) AS incremental
  FROM claim_movement
  WHERE recorded_at < TIMESTAMPTZ '2026-01-15 00:00+00'
    AND accounting_date <= DATE '2025-12-31'
    AND currency = 'EUR'
  GROUP BY 1, 2
),
tri AS (
  SELECT uw_year, dev_year, incremental,
         sum(incremental) OVER (PARTITION BY uw_year ORDER BY dev_year) AS cumulative
  FROM incr
)
SELECT * FROM tri ORDER BY uw_year, dev_year;

-- Volume-weighted age-to-age factors from that triangle.
-- (put the CTEs above in a view "tri" first)
SELECT dev_year,
       round(sum(next_cum) / sum(cumulative), 4) AS factor
FROM (
  SELECT dev_year, cumulative,
         lead(cumulative) OVER (PARTITION BY uw_year ORDER BY dev_year) AS next_cum
  FROM tri
) t
WHERE next_cum IS NOT NULL
GROUP BY dev_year
ORDER BY dev_year;`, note: 'Incurred = payments + reserve changes − recoveries, all as signed deltas. A year with no movement in a period has no row: fill gaps with generate_series before projecting.' },
    { title: 'Chain ladder and Bornhuetter-Ferguson (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.List;

/** Rows = origin years, oldest first. Row i has (n - i) observed cumulative values. */
record Triangle(List<List<BigDecimal>> rows) {
    static final MathContext MC = MathContext.DECIMAL64;

    /** Volume-weighted factor from age d to d+1, over all years that have both. */
    BigDecimal factor(int d) {
        BigDecimal next = BigDecimal.ZERO, cur = BigDecimal.ZERO;
        for (List<BigDecimal> r : rows) {
            if (r.size() > d + 1) { next = next.add(r.get(d + 1)); cur = cur.add(r.get(d)); }
        }
        return cur.signum() == 0 ? BigDecimal.ONE : next.divide(cur, MC);
    }

    /** Cumulative development factor from the latest age of a row to ultimate. */
    BigDecimal cdf(int row, BigDecimal tail) {
        BigDecimal f = tail;
        for (int d = rows.get(row).size() - 1; d < rows.size() - 1; d++) f = f.multiply(factor(d), MC);
        return f;
    }

    BigDecimal latest(int row) { return rows.get(row).getLast(); }

    BigDecimal chainLadderUltimate(int row, BigDecimal tail) {
        return latest(row).multiply(cdf(row, tail), MC).setScale(2, RoundingMode.HALF_UP);
    }

    /** reported + expected ultimate x share still unreported (1 - 1/CDF). */
    BigDecimal bfUltimate(int row, BigDecimal tail, BigDecimal premium, BigDecimal expectedLossRatio) {
        BigDecimal unreported = BigDecimal.ONE.subtract(BigDecimal.ONE.divide(cdf(row, tail), MC));
        BigDecimal ibnr = premium.multiply(expectedLossRatio).multiply(unreported, MC);
        return latest(row).add(ibnr).setScale(2, RoundingMode.HALF_UP);
    }
}

record ReservingRun(long runId, java.time.Instant asAt, String method, String queryVersion) { }`, note: 'A reserving run records its as-at cut-off so the same triangle can be rebuilt later.' },
    { title: 'What changed in prior periods since the last close?', lang: 'sql', code: `-- Movements that belong to periods up to the last close but were recorded after it.
-- This is the explanation for "why is the old diagonal different now?"
SELECT uw_year,
       date_trunc('quarter', accounting_date)::date AS period,
       count(*)    AS late_movements,
       sum(amount) AS late_amount
FROM claim_movement
WHERE accounting_date <= DATE '2025-12-31'
  AND recorded_at     >= TIMESTAMPTZ '2026-01-15 00:00+00'
GROUP BY uw_year, date_trunc('quarter', accounting_date)
ORDER BY abs(sum(amount)) DESC;` }
  ]
});
