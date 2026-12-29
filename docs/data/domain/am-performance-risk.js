IA.register({
  track: 'domain',
  slug: 'am-performance-risk',
  title: 'Performance, benchmarks & risk',
  tagline: 'Performance measurement answers three questions in order: <b>how much</b> did the portfolio return, <b>compared with what</b> (the benchmark), and <b>why</b> (attribution). Risk asks how bumpy the ride was and how far the portfolio can stray from its benchmark.',
  tldr: {
    problem: 'A fund is up 8%. Is that good? Not if the benchmark is up 12%, or if the manager took twice the risk. And the investor who added money just before a fall may have lost money in a fund that reports a gain. One number is never enough, and each number has a precise definition.',
    model: '<b>Time-weighted return (TWR)</b> chains sub-period returns between cash flows, so client deposits and withdrawals do not affect it: it judges the manager. <b>Money-weighted return (MWR / IRR)</b> includes the timing and size of flows: it is what the investor experienced. <b>Active return</b> = portfolio − benchmark. <b>Tracking error</b> = standard deviation of active returns. <b>Attribution</b> splits active return into allocation, selection and interaction.',
    hook: 'Returns <b>multiply</b>, they do not add: +10% then −10% is −1%, not 0. Chain-link (1 + r) for every period, and always say <b>gross or net of fees</b> and <b>against which benchmark</b>.',
    facts: [
      { v: 'Π(1 + rᵢ) − 1', l: 'geometric chain-linking: how sub-period returns combine into a time-weighted return' },
      { v: '× √12', l: 'the usual way to annualise a volatility or tracking error computed from monthly returns' },
      { v: 'IR = active return ÷ tracking error', l: 'the information ratio: benchmark-relative return per unit of benchmark-relative risk' }
    ]
  },
  intro: {
    what: 'A <b>return</b> is the gain or loss over a period as a fraction of the starting value. For a portfolio with money flowing in and out, even that is not obvious, which is why there are two families of return. A <b>benchmark</b> is the yardstick named in the fund’s documents, usually an index such as the S&amp;P 500, an MSCI index or the Bloomberg US Aggregate bond index. The performance team takes valuations from <a href="am-nav-fund-accounting.html">fund accounting</a>, index data from <a href="am-reference-data.html">reference data</a>, and produces the numbers used in client reports, fact sheets, manager pay and marketing.',
    analogy: { icon: '🚗', title: 'The car’s speed vs your own trip', text: 'Time-weighted return is the car’s average speed: a property of the driver and the road, the same whoever is inside. Money-weighted return is how your own journey went: if most of the passengers got on just before the traffic jam, their trip was slow even though the car’s average speed over the whole route was good.' },
    steps: [
      { t: 'Value the portfolio and record flows', d: 'You need market value at the start, at the end and ideally at every external cash flow (client money in or out). Trades inside the portfolio are not external flows.' },
      { t: 'Compute sub-period returns', d: 'For each stretch between cash flows: end value before the flow, divided by start value after the previous flow, minus one.', code: 'r = V_end / V_start − 1' },
      { t: 'Chain-link into a time-weighted return', d: 'Multiply the growth factors. This removes the effect of how much money was present in each sub-period.', code: 'TWR = (1 + r1) × (1 + r2) × … − 1\n     = 1.20 × 0.90 − 1 = +8.0%' },
      { t: 'Compare with the benchmark', d: 'Active (excess) return is portfolio return minus benchmark return over the same period, with the same currency and the same treatment of income.', code: 'active = 6.8% − 5.0% = +1.8% (180 bp)' },
      { t: 'Explain the difference', d: 'Attribution splits the active return: was it from holding more of the sectors that did well (<b>allocation</b>) or from picking better securities inside each sector (<b>selection</b>)?' },
      { t: 'Measure the risk taken', d: 'Volatility of returns, tracking error against the benchmark, the worst peak-to-trough fall (drawdown), and ratios that divide return by risk.' }
    ],
    widget: 'am-performance-risk-intro',
    terms: [
      ['TWR', 'Time-weighted return: the compound return of one unit of money invested for the whole period. Independent of external cash flows.'],
      ['MWR / IRR', 'Money-weighted return: the single discount rate that makes the flows and the end value balance. Depends on flow timing.'],
      ['Gross / net', 'Gross return is before the management fee; net is after. Mutual fund NAV returns are net of all fund expenses.'],
      ['Benchmark', 'The index or blend the portfolio is measured against, fixed in advance.'],
      ['Tracking error', 'The standard deviation of the series of active returns, usually annualised. Low for index funds, higher for active ones.'],
      ['Alpha / beta', 'Beta is the portfolio’s sensitivity to benchmark moves. Alpha is the return left over after accounting for beta.'],
      ['Sharpe ratio', 'Return above the risk-free rate divided by the volatility of returns.'],
      ['Composite', 'In GIPS: all of a firm’s discretionary portfolios managed to the same strategy, reported together.']
    ]
  },
  visual: {
    title: 'Brinson attribution calculator',
    caption: 'Edit the portfolio and benchmark weights and returns for three sectors. The bars split each sector’s contribution into allocation (were you overweight a sector that beat the total benchmark?), selection (did your holdings in the sector beat the benchmark’s?) and interaction (both at once). The three totals always add up to the active return. The small panel below shows the same cash-flow story measured as TWR and as MWR.'
  },
  gotchas: [
    { trap: 'Adding returns across periods', why: 'Returns compound. +10%, −5%, +4% adds to 9.00% but really gives 1.10 × 0.95 × 1.04 − 1 = 8.68%. The gap grows with volatility and time.', fix: 'Always chain-link growth factors. In SQL: <code>exp(sum(ln(1 + r))) − 1</code>. Arithmetic differences are fine for a single period’s active return, but multi-period attribution needs a linking method.' },
    { trap: 'Reporting MWR as the manager’s performance (or TWR as the investor’s experience)', why: 'Start with 100,000; +20% gives 120,000; the client adds 100,000; then −10% leaves 198,000. TWR = 1.2 × 0.9 − 1 = <b>+8%</b>. But the client put in 200,000 and has 198,000: the MWR is about <b>−0.67% per period</b>. Both are correct answers to different questions.', fix: 'TWR for judging managers and comparing with benchmarks (GIPS requires it for most strategies). MWR for a client’s personal return and for private-market funds where the manager controls the cash flows.' },
    { trap: 'Annualising a short period', why: 'A 3% return in one month “annualises” to over 42%, which is meaningless. Standards such as GIPS do not allow annualising periods shorter than a year.', fix: 'Show cumulative return for periods under one year. For longer periods: (1 + R)<sup>1/years</sup> − 1.' },
    { trap: 'Comparing a net portfolio return with a benchmark as if they were alike', why: 'An index has no fees, no trading costs and no cash drag. A fund’s NAV return is net of all of them. Also check dividends: a “price return” index excludes them, a “total return” index reinvests them, and “net total return” deducts withholding tax.', fix: 'State the basis on every figure: gross or net, which index variant, which currency. Use the variant named in the prospectus or mandate.' },
    { trap: 'Month-end Modified Dietz with a big mid-month flow', why: 'Modified Dietz approximates TWR by weighting each flow by the fraction of the period it was invested, assuming a steady return. If a large flow arrives when the market has moved sharply, the approximation can be badly off.', fix: 'Value the portfolio on the day of any large flow (a common policy threshold is 10% of assets) and chain-link the sub-periods. Daily-valued funds avoid the issue: use daily returns.' },
    { trap: 'Attribution that does not add up', why: 'Brinson effects sum exactly to the arithmetic active return for one period only if weights sum to 100% and returns are consistent with those weights. Using end-of-period weights, ignoring intra-period trades, mixing currency effects, or compounding over months all leave an unexplained residual.', fix: 'Use beginning-of-period (or daily) weights, compute daily and link with a recognised smoothing method, and always show the residual. A large residual is a data problem to investigate, not to hide.' },
    { trap: 'Building history from today’s data', why: '<b>Survivorship bias</b>: averaging only funds that still exist ignores those closed for poor returns. <b>Backfill bias</b>: adding a successful fund’s past record after the fact. <b>Look-ahead</b>: using today’s index constituents or sector classifications for past dates.', fix: 'Point-in-time data: constituents, classifications and prices as they were known on each date. Keep dead portfolios in composites for the periods they existed.' }
  ],
  scenarios: [
    { title: 'Index fund shows unexplained tracking error', symptom: 'An international index fund’s daily active returns swing ±40 bp, yet over a month it matches the index within 2 bp.', cause: 'The fund’s NAV uses fair-value adjusted prices at 4 pm Eastern. The index uses each market’s local closing prices and a different FX snapshot. The differences are timing noise that reverses the next day.', fix: 'Explain it as a pricing-basis difference, not a management failure. For monitoring, compute a second series with the portfolio repriced on the index’s basis; report tracking error on monthly data alongside.' },
    { title: 'Client return jumps after a large contribution', symptom: 'A pension client’s account shows +3.2% for the month; the strategy returned +2.1%.', cause: 'A contribution equal to 60% of the account arrived on the 3rd and was booked on the 28th. The new money earned the return for four weeks, but the formula (Modified Dietz) weighted it for two days, so the whole gain was divided by a base that was too small: 2.1% on 160 is a gain of 3.36, divided by about 104 instead of about 160. The monthly calculation had no revaluation at the flow date.', fix: 'Correct the flow date and recompute. Enforce revaluation on large flows, validate flow dates against custodian cash, and flag any account whose return differs from its composite by more than a tolerance.' },
    { title: 'Last quarter’s reported numbers change', symptom: 'A client notices that the Q2 excess return in the Q3 report differs from the one printed in the Q2 report.', cause: 'The benchmark provider restated an index return, and a late-booked trade changed a portfolio valuation. The system overwrote history.', fix: 'Store returns bitemporally: what was published and what is now correct. Define a materiality policy for restating published performance and disclose restatements. Freeze period-end data after sign-off.' },
    { title: 'Marketing shows the best account', symptom: 'A prospect is given the track record of one separate account that outperformed the others in the same strategy.', cause: 'No composite discipline: a representative account was chosen after the fact.', fix: 'Follow GIPS: define composites up front, include every fee-paying discretionary portfolio in the strategy, asset-weight their returns, show dispersion, and document rules for when a portfolio enters or leaves the composite.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three sub-period returns of +10%, −5% and +4% are chain-linked and, for comparison, simply added. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // sub-period returns between external cash flows, in percent
        String[] periods = { "10.00", "-5.00", "4.00" };
        BigDecimal growth = BigDecimal.ONE;
        BigDecimal sum = BigDecimal.ZERO;
        for (String p : periods) {
            BigDecimal r = new BigDecimal(p).movePointLeft(2);
            growth = growth.multiply(BigDecimal.ONE.add(r));   // chain-link: multiply (1 + r)
            sum = sum.add(new BigDecimal(p));
        }
        BigDecimal twr = growth.subtract(BigDecimal.ONE).movePointRight(2).setScale(2, RoundingMode.HALF_UP);
        System.out.println("linked=" + twr + "% added=" + sum + "%");
    }
}`, options: ['linked=9.00% added=9.00%', 'linked=8.68% added=9.00%', 'linked=9.32% added=9.00%', 'linked=8.68% added=8.68%'], answer: 1, run: true, expect: 'linked=8.68% added=9.00%', explain: '1.10 × 0.95 = 1.045; × 1.04 = 1.0868, so the time-weighted return is <b>8.68%</b>. Adding gives 9.00%, which overstates it. Compounding a gain and a loss always lands below the simple sum.' },
    { kind: 'predict', q: 'Two sectors. Portfolio weights 60/40, benchmark 40/60. Portfolio returns 10% and 2%; benchmark returns 8% and 3%. What does the Brinson calculation print?', code: `import java.math.BigDecimal;

public class Main {
    record Sector(String name, String wp, String wb, String rp, String rb) {}
    static BigDecimal n(String s) { return new BigDecimal(s); }
    public static void main(String[] a) {
        Sector[] s = { new Sector("Tech", "0.60", "0.40", "0.10", "0.08"),
                       new Sector("Energy", "0.40", "0.60", "0.02", "0.03") };
        BigDecimal rbTotal = BigDecimal.ZERO, rpTotal = BigDecimal.ZERO;
        for (Sector x : s) { rbTotal = rbTotal.add(n(x.wb()).multiply(n(x.rb()))); rpTotal = rpTotal.add(n(x.wp()).multiply(n(x.rp()))); }
        BigDecimal alloc = BigDecimal.ZERO, sel = BigDecimal.ZERO, inter = BigDecimal.ZERO;
        for (Sector x : s) {
            BigDecimal dw = n(x.wp()).subtract(n(x.wb())), dr = n(x.rp()).subtract(n(x.rb()));
            alloc = alloc.add(dw.multiply(n(x.rb()).subtract(rbTotal)));
            sel = sel.add(n(x.wb()).multiply(dr));
            inter = inter.add(dw.multiply(dr));
        }
        BigDecimal bp = new BigDecimal("10000");
        System.out.println("alloc=" + alloc.multiply(bp).intValueExact() + "bp sel=" + sel.multiply(bp).intValueExact()
                + "bp inter=" + inter.multiply(bp).intValueExact() + "bp active=" + rpTotal.subtract(rbTotal).multiply(bp).intValueExact() + "bp");
    }
}`, options: ['alloc=100bp sel=20bp inter=60bp active=180bp', 'alloc=60bp sel=80bp inter=40bp active=180bp', 'alloc=100bp sel=80bp inter=0bp active=180bp', 'alloc=180bp sel=0bp inter=0bp active=180bp'], answer: 0, run: true, expect: 'alloc=100bp sel=20bp inter=60bp active=180bp', explain: 'Benchmark total = 0.4 × 8 + 0.6 × 3 = 5.0%; portfolio = 0.6 × 10 + 0.4 × 2 = 6.8%; active 1.8%. <b>Allocation</b>: 0.2 × (8 − 5) + (−0.2) × (3 − 5) = 0.6 + 0.4 = 1.0%. <b>Selection</b>: 0.4 × 2 + 0.6 × (−1) = 0.2%. <b>Interaction</b>: 0.2 × 2 + (−0.2) × (−1) = 0.6%. Sum 1.8%.' },
    { kind: 'predict', q: 'Four months of fund and benchmark returns. What are the mean active return and the tracking error (sample standard deviation), monthly and annualised?', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // monthly returns in percent
        String[] fund  = { "2.0", "-1.0", "3.5", "0.5" };
        String[] bench = { "1.5", "-0.5", "2.5", "1.0" };
        int n = fund.length;
        BigDecimal[] active = new BigDecimal[n];
        BigDecimal mean = BigDecimal.ZERO;
        for (int i = 0; i < n; i++) { active[i] = new BigDecimal(fund[i]).subtract(new BigDecimal(bench[i])); mean = mean.add(active[i]); }
        mean = mean.divide(BigDecimal.valueOf(n));
        BigDecimal ss = BigDecimal.ZERO;
        for (BigDecimal x : active) ss = ss.add(x.subtract(mean).pow(2));
        BigDecimal monthlyTe = ss.divide(BigDecimal.valueOf(n - 1), MathContext.DECIMAL64).sqrt(MathContext.DECIMAL64);  // sample std dev
        BigDecimal annualTe = monthlyTe.multiply(new BigDecimal("12").sqrt(MathContext.DECIMAL64));
        System.out.println("mean=" + mean + " TE monthly=" + monthlyTe.setScale(2, RoundingMode.HALF_UP)
                + " annual=" + annualTe.setScale(2, RoundingMode.HALF_UP));
    }
}`, options: ['mean=0.125 TE monthly=0.75 annual=2.60', 'mean=0.125 TE monthly=0.65 annual=2.25', 'mean=0.500 TE monthly=0.75 annual=9.00', 'mean=0.125 TE monthly=0.75 annual=9.00'], answer: 0, run: true, expect: 'mean=0.125 TE monthly=0.75 annual=2.60', explain: 'Active returns: +0.5, −0.5, +1.0, −0.5; mean 0.125. Squared deviations sum to 1.6875; divided by n − 1 = 3 gives 0.5625; square root <b>0.75%</b> per month. Annualised: 0.75 × √12 ≈ <b>2.60%</b>. Multiplying by 12 instead of √12 is the classic error.' },
    { kind: 'concept', q: 'A client starts with 100,000. The portfolio gains 20%, the client adds 100,000, then the portfolio loses 10%, ending at 198,000. Which is true?', options: ['TWR and MWR are both +8%', 'TWR is +8%; MWR is negative because more money was invested during the losing period', 'TWR is −1%; MWR is +8%', 'Neither can be computed without daily prices'], answer: 1, explain: 'TWR = 1.2 × 0.9 − 1 = +8%, ignoring flow size. The client contributed 200,000 and holds 198,000, so the money-weighted return is negative (about −0.67% per period). The manager is judged on the +8%.' },
    { kind: 'concept', q: 'A fund returns 9% with a tracking error of 4%; its benchmark returns 7%. What is the information ratio?', options: ['2.25', '0.50', '1.75', '0.29'], answer: 1, explain: 'Active return = 9 − 7 = 2%. IR = 2 / 4 = <b>0.5</b>. Sharpe would instead use return above the risk-free rate divided by the fund’s own total volatility.' },
    { kind: 'concept', q: 'A portfolio’s value goes 100 → 120 → 90 → 110. What is the maximum drawdown?', options: ['−10%', '−25%', '−30%', '+10%'], answer: 1, explain: 'Drawdown is measured from the highest previous peak to the following trough: (90 − 120) / 120 = <b>−25%</b>. The start value is irrelevant once a higher peak is reached.' },
    { kind: 'concept', q: 'A portfolio holds 50% A and 50% B. The benchmark holds 30% A, 30% B and 40% C. What is the active share?', options: ['20%', '40%', '80%', '100%'], answer: 1, explain: 'Active share = ½ × Σ|w<sub>p</sub> − w<sub>b</sub>| = ½ × (20 + 20 + 40) = <b>40%</b>. 0% is a perfect index copy; 100% has no overlap with the benchmark.' },
    { kind: 'concept', q: 'Why does GIPS require firms to report composites rather than a representative account?', options: ['Composites are easier to calculate', 'To stop firms showing only their best-performing portfolio: all portfolios in the strategy must be included', 'Because regulators ban single-account returns', 'To hide fees'], answer: 1, explain: 'The Global Investment Performance Standards (from CFA Institute) aim at fair representation and full disclosure. Composites prevent cherry-picking and survivorship in presented track records.' }
  ],
  interview: [
    { q: 'Time-weighted vs money-weighted return: explain with an example.', a: '<p><b>TWR</b> breaks the period at each external cash flow, computes each sub-period’s return and multiplies the growth factors. Flow sizes drop out, so it measures the manager’s decisions. <b>MWR</b> is the internal rate of return over the actual cash flows, so heavily funded sub-periods count for more.</p><p>Example: 100,000 grows 20% to 120,000; the client adds 100,000; the portfolio falls 10% to 198,000. TWR = 1.2 × 0.9 − 1 = +8%. MWR solves 100,000(1+r)² + 100,000(1+r) = 198,000, giving r ≈ −0.67% per period. The client lost money in a strategy that made 8%.</p>', fu: 'Which does a mutual fund publish? TWR, from NAV per share with distributions reinvested. NAV per share is naturally flow-independent because flows create or cancel shares at NAV.', lvl: 'core' },
    { q: 'How do you calculate a fund’s total return from NAVs?', a: '<p>Per period: (NAV<sub>end</sub> + distributions per share reinvested) / NAV<sub>start</sub> − 1, with each distribution reinvested at the ex-date NAV. Chain the periods. Because subscriptions and redemptions happen at NAV and change the share count, the NAV-per-share series is already time-weighted. This is the net return; adding back the expense ratio approximates gross.</p>', lvl: 'core' },
    { q: 'What is Modified Dietz and when is it acceptable?', a: '<p>An approximation of TWR that needs only start and end values plus dated flows: R = (V<sub>end</sub> − V<sub>start</sub> − ΣCF) / (V<sub>start</sub> + Σ w<sub>i</sub>CF<sub>i</sub>), where w<sub>i</sub> is the fraction of the period the flow was invested. It is accurate when flows are small relative to assets or markets are calm. With large flows the portfolio should be revalued on the flow date and the sub-periods linked. Daily-priced portfolios simply use daily returns.</p>', lvl: 'deep' },
    { q: 'Define active return, tracking error and information ratio.', a: '<p><b>Active return</b>: portfolio return minus benchmark return. <b>Tracking error</b>: the standard deviation of periodic active returns, annualised (monthly × √12). It measures how consistently the portfolio follows the benchmark: a few basis points for index funds, several percent for concentrated active funds. <b>Information ratio</b>: annualised active return divided by tracking error, a measure of skill per unit of active risk. “Ex-post” uses realised returns; “ex-ante” is a forecast from a risk model and current holdings.</p>', lvl: 'core' },
    { q: 'Explain alpha, beta and the Sharpe ratio.', a: '<p><b>Beta</b> is the slope of portfolio returns against benchmark returns: beta 1.2 means the portfolio tends to move 1.2% for each 1% market move. <b>Alpha</b> is the return not explained by that market exposure: R<sub>p</sub> − [R<sub>f</sub> + β(R<sub>b</sub> − R<sub>f</sub>)]. <b>Sharpe ratio</b> = (R<sub>p</sub> − R<sub>f</sub>) / σ<sub>p</sub>: excess return over the risk-free rate per unit of total volatility. A fund can beat its benchmark with zero alpha simply by having beta above one in a rising market.</p>', lvl: 'core' },
    { q: 'Walk me through Brinson attribution.', a: '<p>For each sector, with portfolio and benchmark weights w<sub>p</sub>, w<sub>b</sub> and returns R<sub>p</sub>, R<sub>b</sub>, and total benchmark return R<sub>B</sub>:</p><ul><li><b>Allocation</b> = (w<sub>p</sub> − w<sub>b</sub>)(R<sub>b</sub> − R<sub>B</sub>): reward for overweighting sectors that beat the overall benchmark.</li><li><b>Selection</b> = w<sub>b</sub>(R<sub>p</sub> − R<sub>b</sub>): reward for better securities inside the sector.</li><li><b>Interaction</b> = (w<sub>p</sub> − w<sub>b</sub>)(R<sub>p</sub> − R<sub>b</sub>): the joint effect, often folded into selection.</li></ul><p>Worked case: weights 60/40 vs 40/60, returns 10%/2% vs 8%/3%. Benchmark 5.0%, portfolio 6.8%. Allocation +1.0%, selection +0.2%, interaction +0.6%: total +1.8%.</p>', fu: 'Fixed income? Sector-based Brinson fits equities. Bond attribution usually decomposes into <a href="am-fixed-income.html">duration/yield-curve</a>, spread, carry and selection effects.', lvl: 'deep' },
    { q: 'What is a factor model?', a: '<p>A way to explain returns and risk by exposures to common drivers instead of individual securities: market, size, value, momentum, quality, plus sectors, countries and currencies for equities; rates and credit spreads for bonds. Portfolio risk = factor exposures × factor covariance + security-specific risk. It powers ex-ante tracking error, risk decomposition and factor-based attribution. The system implication is a daily feed of exposures and covariances from a model vendor, mapped to your holdings.</p>', lvl: 'deep' },
    { q: 'What is VaR and what are its limits?', a: '<p>Value at Risk is a loss threshold for a confidence level and horizon: a one-day 95% VaR of $1m means a loss greater than $1m is expected on about 1 day in 20. Methods: historical simulation, parametric (variance-covariance), Monte Carlo. Limits: it says nothing about how bad the loss is beyond the threshold, depends on the history used, and can understate risk in calm periods. It is complemented by stress tests and expected shortfall. UCITS funds must measure global exposure, some using VaR. More in <a href="bank-risk-capital.html">risk, capital &amp; regulation</a>.</p>', lvl: 'deep' },
    { q: 'What are the GIPS standards?', a: '<p>Voluntary global standards from CFA Institute for calculating and presenting investment performance. Core ideas: the firm is defined clearly; every actual, fee-paying, discretionary portfolio belongs to a <b>composite</b> of like strategies; returns are time-weighted (money-weighted in specific cases such as <a href="am-private-markets.html">private funds</a>), asset-weighted within the composite; required disclosures include dispersion, fees and benchmark; history must be presented consistently. Institutional consultants commonly expect compliance.</p>', lvl: 'core' },
    { q: 'Gross vs net of fees: which do you show, and how do you convert?', a: '<p>Net is what the investor received. Gross shows investment skill before the fee and lets clients with different fee rates compare. Funds: NAV-based returns are net of all expenses. Separate accounts: returns are often computed gross and reduced by the actual or a model fee, deducted at the frequency it is charged. Regulators expect net returns to be shown with at least equal prominence in marketing (in the US, the SEC marketing rule). Always label the basis.</p>', lvl: 'core' },
    { q: 'What data problems break performance systems?', a: '<ul><li>Cash flows with the wrong date or classified wrongly (an internal transfer treated as external).</li><li>Prices on a different basis from the benchmark (close time, FX rate, fair value).</li><li>Missing or late corporate actions causing false jumps.</li><li>Benchmark constituents or classifications not point-in-time.</li><li>Restated accounting data overwriting published returns.</li></ul><p>Controls: reconcile performance market values to the accounting book, tolerance checks of portfolio return against benchmark and composite peers, and a locked, versioned period close.</p>', lvl: 'deep' },
    { q: 'How would you design the storage for returns so that numbers are reproducible?', a: '<p>Store the lowest-level facts (daily valuation, daily external flows, daily benchmark return) and derive everything else. Keep derived daily returns as rows with a calculation version. Never store only cumulative figures. Make period returns a deterministic function of daily factors, so month-to-date, year-to-date and since-inception are consistent. Add system-time versioning and a “published” marker for client-reported periods, so a restatement is a deliberate, auditable act.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'TWR, Modified Dietz & Brinson (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

record Valuation(LocalDate date, BigDecimal valueBeforeFlow, BigDecimal externalFlow) {}   // flow happens at end of day
record Flow(LocalDate date, BigDecimal amount) {}
record SectorRow(String sector, BigDecimal wp, BigDecimal wb, BigDecimal rp, BigDecimal rb) {}
record Effects(BigDecimal allocation, BigDecimal selection, BigDecimal interaction) {
    BigDecimal total() { return allocation.add(selection).add(interaction); }
}

final class Performance {
    static final MathContext MC = MathContext.DECIMAL64;

    /** True time-weighted return: chain-link sub-periods split at every valuation point. */
    static BigDecimal twr(List<Valuation> v) {
        BigDecimal growth = BigDecimal.ONE;
        for (int i = 1; i < v.size(); i++) {
            BigDecimal start = v.get(i - 1).valueBeforeFlow().add(v.get(i - 1).externalFlow());
            growth = growth.multiply(v.get(i).valueBeforeFlow().divide(start, MC), MC);
        }
        return growth.subtract(BigDecimal.ONE);
    }

    /** Modified Dietz: flows weighted by the fraction of the period they were invested. */
    static BigDecimal modifiedDietz(BigDecimal begin, BigDecimal end, LocalDate from, LocalDate to, List<Flow> flows) {
        BigDecimal days = BigDecimal.valueOf(ChronoUnit.DAYS.between(from, to));
        BigDecimal sum = BigDecimal.ZERO, weighted = BigDecimal.ZERO;
        for (Flow f : flows) {
            BigDecimal w = BigDecimal.valueOf(ChronoUnit.DAYS.between(f.date(), to)).divide(days, MC);
            sum = sum.add(f.amount());
            weighted = weighted.add(f.amount().multiply(w));
        }
        return end.subtract(begin).subtract(sum).divide(begin.add(weighted), MC);
    }

    /** Single-period Brinson-Fachler effects, summed over sectors. */
    static Effects brinson(List<SectorRow> rows) {
        BigDecimal rB = rows.stream().map(r -> r.wb().multiply(r.rb())).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal a = BigDecimal.ZERO, s = BigDecimal.ZERO, x = BigDecimal.ZERO;
        for (SectorRow r : rows) {
            BigDecimal dw = r.wp().subtract(r.wb()), dr = r.rp().subtract(r.rb());
            a = a.add(dw.multiply(r.rb().subtract(rB)));
            s = s.add(r.wb().multiply(dr));
            x = x.add(dw.multiply(dr));
        }
        return new Effects(a, s, x);
    }

    static BigDecimal annualise(BigDecimal cumulative, double years) {
        if (years < 1.0) throw new IllegalArgumentException("do not annualise periods under one year");
        return BigDecimal.valueOf(Math.pow(BigDecimal.ONE.add(cumulative).doubleValue(), 1.0 / years) - 1)
                         .setScale(6, RoundingMode.HALF_UP);
    }
}`, note: 'Money amounts stay BigDecimal. The one place a double appears is the fractional power in annualising, where the result is a rate, not money.' },
    { title: 'Returns, tracking error & drawdown (Postgres)', lang: 'sql', code: `-- daily_return(portfolio_id, d, r_port, r_bench): one row per business day, already time-weighted.

-- Month and year-to-date returns by chain-linking: exp(sum(ln(1+r))) - 1
SELECT portfolio_id, date_trunc('month', d)::date AS month,
       exp(sum(ln(1 + r_port)))  - 1 AS port_return,
       exp(sum(ln(1 + r_bench))) - 1 AS bench_return,
       exp(sum(ln(1 + r_port))) - exp(sum(ln(1 + r_bench))) AS active_return
FROM daily_return
WHERE d >= DATE '2026-01-01'
GROUP BY portfolio_id, date_trunc('month', d);

-- Annualised ex-post tracking error from monthly active returns (36 months).
WITH m AS (
  SELECT portfolio_id, date_trunc('month', d) AS month,
         exp(sum(ln(1 + r_port))) - exp(sum(ln(1 + r_bench))) AS active
  FROM daily_return
  WHERE d >= DATE '2024-01-01' AND d < DATE '2027-01-01'
  GROUP BY 1, 2
)
SELECT portfolio_id,
       avg(active) * 12                    AS annual_active_return,
       stddev_samp(active) * sqrt(12)      AS tracking_error,
       avg(active) * 12 / nullif(stddev_samp(active) * sqrt(12), 0) AS information_ratio
FROM m GROUP BY portfolio_id;

-- Maximum drawdown: compare the wealth index with its running peak.
WITH w AS (
  SELECT portfolio_id, d,
         exp(sum(ln(1 + r_port)) OVER (PARTITION BY portfolio_id ORDER BY d)) AS wealth
  FROM daily_return
), p AS (
  SELECT *, max(wealth) OVER (PARTITION BY portfolio_id ORDER BY d) AS peak FROM w
)
SELECT portfolio_id, min(wealth / peak - 1) AS max_drawdown
FROM p GROUP BY portfolio_id;`, note: 'Window functions make chain-linking and running peaks one pass each. <code>stddev_samp</code> is the n − 1 version used for tracking error.' }
  ]
});
