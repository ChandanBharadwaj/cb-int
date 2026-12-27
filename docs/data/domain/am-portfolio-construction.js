IA.register({
  track: 'domain',
  slug: 'am-portfolio-construction',
  title: 'Portfolio construction, rebalancing & tax',
  tagline: 'Picking good securities is half the job. The other half is deciding <b>how much of each</b>, keeping it that way as markets move, and doing so without giving the gain away in <b>trading costs and tax</b>. This page follows a portfolio from target weights to tax lots.',
  tldr: {
    problem: 'A client agrees to 60% equities and 40% bonds. A year later the market has turned it into 66/34 and the client carries more risk than agreed. Selling to fix it costs money and may create a tax bill that depends on which shares, bought when, are sold. Multiply by a million accounts and it becomes a software problem.',
    model: '<b>Target</b> (strategic weights, possibly tilted) → <b>compare</b> with actual weights → if outside the <b>drift band</b>, compute trades → check constraints, cash and costs → choose <b>tax lots</b> → avoid <b>wash sales</b> → send orders. Diversification works because assets do not move together: portfolio risk is less than the weighted average of the parts.',
    hook: 'A rebalance has three separate questions: <b>when</b> to trade (calendar or band), <b>what</b> to trade (back to target or only to the edge), and <b>which lots</b> to sell. The third can change the tax result from a gain to a loss without changing the portfolio.',
    facts: [
      { v: 'σ² = w₁²σ₁² + w₂²σ₂² + 2w₁w₂ρσ₁σ₂', l: 'two-asset portfolio variance: the correlation ρ is where diversification comes from' },
      { v: '30 + 1 + 30 = 61 days', l: 'the US wash-sale window: 30 days before the loss sale, the sale day, and 30 days after' },
      { v: 'more than 1 year', l: 'US holding period for a long-term capital gain, normally taxed at a lower rate than a short-term one' }
    ]
  },
  intro: {
    what: 'An <b>asset class</b> is a group of investments that behave alike: equities, government bonds, corporate bonds, real estate, cash. <b>Asset allocation</b> is the split between them, and it explains most of how bumpy a diversified portfolio is. A long-term target split is <b>strategic</b>; a deliberate, temporary tilt away from it is <b>tactical</b>. Portfolio construction then turns the split into holdings, and <b>rebalancing</b> keeps it there. The same machinery serves an index fund, a pension mandate, a digital adviser and a taxable family account; only the constraints differ. The order that results follows the <a href="am-order-lifecycle.html">order lifecycle</a>. <i>The tax parts below describe US federal rules in general terms, for education. They are not tax advice, and other countries work differently.</i>',
    analogy: { icon: '🌱', title: 'Keeping a garden in shape', text: 'You plan 60% roses and 40% herbs. The roses grow faster and crowd out the herbs. Cutting back every day wastes time and harms the plants; never cutting ruins the plan. So you set a rule: trim when roses pass 65%. And you do not cut just anywhere: some branches cost more to remove than others. The plan is the allocation, the rule is the drift band, and the choice of branch is the tax lot.' },
    steps: [
      { t: 'Set the objective', d: 'Return needed, loss that can be tolerated, horizon, cash needs, tax status, exclusions (“no tobacco”, “do not sell my employer shares”).' },
      { t: 'Choose the strategic allocation', d: 'Combine long-run estimates of return, volatility and correlation into target weights.', code: '60% equity (σ 16%), 40% bonds (σ 6%), ρ = 0.2\nweighted average σ = 12.0%\nportfolio σ        = 10.35%' },
      { t: 'Pick the holdings', d: 'Fund the weights with funds, ETFs or securities. For an index: hold everything (full replication) or a sample that behaves the same.' },
      { t: 'Watch the drift', d: 'Each night value the positions, compute actual weights and compare them with the band around each target.', code: '1,000,000 at 60/40; equity +20%, bonds −2%\n→ 720,000 / 392,000 = 64.7% / 35.3%' },
      { t: 'Compute trades', d: 'If a band is broken, find trades that restore the weights, subject to cash, minimum trade size, turnover and restrictions. Use new cash and withdrawals first: they rebalance for free.', code: 'equity target = 60% × 1,112,000 = 667,200\nsell 52,800 equity, buy 52,800 bonds' },
      { t: 'Choose tax lots', d: 'In a taxable account decide which purchase lots are sold. Prefer high-cost and long-term lots; look for losses worth taking.' },
      { t: 'Check and trade', d: 'Run guideline compliance and wash-sale checks across the household, block orders with other accounts, allocate fills back.' },
      { t: 'Record and explain', d: 'Store the inputs (weights, prices, model version), the reason for each trade and the lots closed. Report realised gains.' }
    ],
    widget: 'am-portfolio-construction-intro',
    terms: [
      ['Strategic allocation (SAA)', 'The long-term target mix, reviewed perhaps yearly.'],
      ['Tactical allocation (TAA)', 'A temporary, limited tilt based on a view, e.g. equities +3 points.'],
      ['Correlation (ρ)', 'From −1 to +1: how closely two returns move together. Below 1, mixing reduces risk.'],
      ['Mean-variance optimisation', 'Find weights with the highest expected return for a given variance. Its inputs are estimates, so its output is fragile.'],
      ['Drift band', 'How far a weight may move from target before trading, e.g. ±5 points.'],
      ['Turnover', 'Trading as a share of the portfolio. In US fund reporting: the lesser of purchases and sales divided by average assets.'],
      ['Model portfolio', 'A published list of target weights that many accounts follow.'],
      ['SMA / UMA', 'Separately managed account: the client owns the securities directly. A unified managed account holds several strategies as sleeves in one account.'],
      ['Overlay', 'A layer on top of the holdings that adjusts exposure (often futures) or coordinates tax and trades across sleeves.'],
      ['Tax lot', 'One purchase: date, quantity, cost. The unit in which gains are measured.'],
      ['Wash sale', 'US rule: a loss is disallowed for now if substantially identical securities are bought within 30 days before or after the sale.'],
      ['Direct indexing', 'Holding an index’s stocks individually in the client’s account to customise it and harvest losses stock by stock.']
    ]
  },
  visual: {
    title: 'Drift-band rebalancer with tax lots',
    caption: 'Move the market sliders. Each asset shows its weight against its target and band. When a marker leaves its band the rebalancer sells and buys back to target. Then switch the lot method: the trades and the final portfolio are identical, but the realised gain and the estimated tax are not.'
  },
  gotchas: [
    { trap: 'Averaging volatilities', why: '60% at 16% and 40% at 6% averages to 12.0%. With correlation 0.2 the portfolio’s volatility is √(0.096² + 0.024² + 2 × 0.096 × 0.024 × 0.2) = <b>10.35%</b>.', fix: 'Use the covariance matrix. And look at contributions: here equities are 60% of the money but <b>90% of the variance</b>. A “balanced” portfolio by capital is an equity portfolio by risk.' },
    { trap: 'Trusting an optimiser’s output', why: 'Two similar assets, both 15% volatile, correlation 0.95, risk aversion 4. With equal expected returns the answer is 50/50. Raise one estimate by half a percentage point and it becomes about <b>106% / −6%</b>. Nobody knows expected returns to half a point.', fix: 'Add limits (long-only, max weight, max turnover), pull estimates toward a sensible prior (shrinkage, Black-Litterman), penalise trading costs, and test how weights change when inputs change.' },
    { trap: 'Correlations taken from calm years', why: 'Diversification tends to be weakest when needed: in crises many risky assets fall together, and stock-bond correlation has changed sign across decades.', fix: 'Stress the correlation matrix, use several windows, and show loss scenarios next to volatility. After any manual change, check that the matrix is still positive semi-definite or the optimiser will find “negative risk”.' },
    { trap: 'Rebalancing on a calendar date only', why: 'On a quarterly schedule a portfolio can sit far off target for weeks in a crash, or trade for a 0.3-point drift and pay costs for nothing.', fix: 'Common pattern: check daily, trade when a band is broken, plus a periodic review. Wider bands for volatile or expensive assets. Put new money into the underweight asset first.' },
    { trap: 'Calling the wash-sale window “30 days”', why: 'It runs 30 days <b>before and after</b> the sale: 61 days. A purchase three weeks before the loss sale counts. So does an automatic dividend reinvestment.', fix: 'Check purchases in both directions, including pending orders and reinvestments, before harvesting; block or warn on re-buys for 30 days after.' },
    { trap: 'Checking wash sales in one account only', why: 'The rule follows the taxpayer, not the account. A purchase in the same person’s IRA or by a spouse can trigger it. With an IRA purchase, IRS guidance says the loss is disallowed and the IRA basis does not rise, so the loss is gone for good. Broker tax forms usually cover matches only within one account.', fix: 'Run the check at household level over all linked accounts, including managed ones. Say clearly that accounts held elsewhere are invisible to you.' },
    { trap: 'Thinking harvesting makes tax disappear', why: 'Selling at a 10,000 loss and buying a similar fund lowers your cost basis by 10,000, so a later gain is 10,000 larger. Mostly it <b>defers</b> tax. The benefit is the time value, a possible lower rate later, and use against gains now.', fix: 'Report “tax deferred”, not “tax saved”, and include trading costs. In a tax-deferred account such as a 401(k) harvesting has no value at all.' },
    { trap: 'Rounding and dust', why: 'Model weights × account value gives fractions of shares and $3 trades. Thousands of accounts create thousands of pointless orders, and rounding up can overdraw cash.', fix: 'Minimum trade size, whole-share or fractional rules per instrument, sells before buys, round buys down, keep a cash buffer, and make the residual explicit.' }
  ],
  scenarios: [
    { title: 'Model change triggers a tax bill', symptom: 'After a model update replaced one large-cap fund with a cheaper one, clients complain about large realised gains.', cause: 'The engine treated the swap as an ordinary trade: sell 100% of the old fund, FIFO, in taxable accounts that had held it for ten years.', fix: 'Add a gain budget per account and a transition rule: in taxable accounts keep the old fund as an accepted substitute, direct new money to the new one, sell only high-cost lots. Simulate realised gains for every account before releasing a model change.' },
    { title: 'Harvested loss disallowed', symptom: 'The year-end tax form shows most of a harvested loss as a wash sale.', cause: 'The engine sold a fund at a loss and bought a replacement. Eleven days later the old fund’s dividend, still set to reinvest, bought more of the same fund in another account of the client.', fix: 'On harvest, switch reinvestment off for the household, put a 30-day do-not-buy restriction on the sold security, and re-check on every buy, including reinvestments and recurring investments. Note that only the matched quantity is disallowed.' },
    { title: 'Two sleeves trade against each other', symptom: 'In one managed account a growth sleeve sold 400 shares of a stock on the same day a value sleeve bought 380.', cause: 'Each strategy manager’s model was run separately. Nobody netted across the account.', fix: 'An overlay step: net all sleeves’ desired trades first, transfer lots between sleeves internally, send only the net 20 shares to market. Saves cost and avoids a possible wash sale.' },
    { title: 'Index fund lags after an index rebalance', symptom: 'A sampled small-cap index fund trails its benchmark by 25 bp in the month of the annual reconstitution.', cause: 'The optimiser’s turnover limit stopped it from buying several additions on the effective date; those stocks rose before they were bought.', fix: 'Relax the turnover limit for index events, use the provider’s announced pro-forma file in advance, and set the tracking-error budget by source: sampling, cash, timing. Review as <a href="am-performance-risk.html">tracking difference</a>, not as a trading error.' }
  ],
  puzzles: [
    { kind: 'predict', q: '60% in an asset with 16% volatility, 40% in one with 6%, correlation 0.2. What are the portfolio’s volatility and the first asset’s share of the variance?', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        MathContext mc = MathContext.DECIMAL64;
        BigDecimal x = new BigDecimal("0.60").multiply(new BigDecimal("16"));   // weighted vol, in points
        BigDecimal y = new BigDecimal("0.40").multiply(new BigDecimal("6"));
        BigDecimal cov = x.multiply(y).multiply(new BigDecimal("0.2"));
        BigDecimal var = x.pow(2).add(y.pow(2)).add(cov.multiply(BigDecimal.TWO));
        BigDecimal vol = var.sqrt(mc).setScale(2, RoundingMode.HALF_UP);
        BigDecimal share = x.pow(2).add(cov).multiply(new BigDecimal("100")).divide(var, 1, RoundingMode.HALF_UP);
        System.out.println("average=" + x.add(y).setScale(2) + " vol=" + vol + " equityRisk=" + share + "%");
    }
}`, options: ['average=12.00 vol=12.00 equityRisk=60.0%', 'average=12.00 vol=9.90 equityRisk=94.1%', 'average=12.00 vol=10.35 equityRisk=60.0%', 'average=12.00 vol=10.35 equityRisk=90.3%'], answer: 3, run: true, expect: 'average=12.00 vol=10.35 equityRisk=90.3%', explain: 'Weighted volatilities 9.6 and 2.4. Variance = 92.16 + 5.76 + 2 × 4.608 = 107.136, square root <b>10.35</b>. The equity contribution is its own variance plus half of the shared term: 96.768 / 107.136 = <b>90.3%</b>. The 9.90 answer is what zero correlation would give.' },
    { kind: 'predict', q: 'You own 1,000 shares in three lots and sell 500 at $100. What is the realised gain under FIFO, highest cost first and average cost?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Lot(int year, int qty, BigDecimal cost) {}
    static BigDecimal gain(List<Lot> order, int sell, BigDecimal px) {
        BigDecimal g = BigDecimal.ZERO;
        for (Lot l : order) {
            int q = Math.min(sell, l.qty());
            g = g.add(px.subtract(l.cost()).multiply(BigDecimal.valueOf(q)));
            sell -= q;
        }
        return g;
    }
    public static void main(String[] a) {
        List<Lot> lots = List.of(new Lot(2019, 300, new BigDecimal("60")),
                new Lot(2024, 400, new BigDecimal("95")), new Lot(2026, 300, new BigDecimal("110")));
        BigDecimal px = new BigDecimal("100");
        List<Lot> hifo = new ArrayList<>(lots);
        hifo.sort(Comparator.comparing(Lot::cost).reversed());
        BigDecimal cost = BigDecimal.ZERO; int shares = 0;
        for (Lot l : lots) { cost = cost.add(l.cost().multiply(BigDecimal.valueOf(l.qty()))); shares += l.qty(); }
        BigDecimal avg = px.subtract(cost.divide(BigDecimal.valueOf(shares))).multiply(BigDecimal.valueOf(500));
        System.out.println("FIFO=" + gain(lots, 500, px) + " HIFO=" + gain(hifo, 500, px) + " AVG=" + avg);
    }
}`, options: ['FIFO=13000 HIFO=-2000 AVG=5500', 'FIFO=5500 HIFO=5500 AVG=5500', 'FIFO=-2000 HIFO=13000 AVG=5500', 'FIFO=20000 HIFO=-5000 AVG=5500'], answer: 0, run: true, expect: 'FIFO=13000 HIFO=-2000 AVG=5500', explain: '<b>FIFO</b>: 300 × 40 + 200 × 5 = 13,000 gain. <b>Highest cost first</b> (a use of specific identification): 300 × (−10) + 200 × 5 = −2,000. <b>Average</b>: cost 89 per share, 500 × 11 = 5,500. Same sale, same cash of 50,000, three tax results. The unsold shares carry the difference forward.' },
    { kind: 'predict', q: 'Sold 100 shares at $40 that cost $50. Ten days later, bought 60 shares of the same stock at $42. Apply the US wash-sale rule. What prints?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Main {
    public static void main(String[] a) {
        LocalDate sold = LocalDate.of(2026, 11, 2), bought = LocalDate.of(2026, 11, 12);
        BigDecimal lossPerShare = new BigDecimal("50").subtract(new BigDecimal("40"));
        int soldQty = 100, boughtQty = 60;
        boolean inWindow = Math.abs(ChronoUnit.DAYS.between(sold, bought)) <= 30;
        int matched = inWindow ? Math.min(soldQty, boughtQty) : 0;
        BigDecimal disallowed = lossPerShare.multiply(BigDecimal.valueOf(matched));
        BigDecimal allowed = lossPerShare.multiply(BigDecimal.valueOf(soldQty)).subtract(disallowed);
        BigDecimal basis = new BigDecimal("42").add(disallowed.divide(BigDecimal.valueOf(boughtQty), 2, RoundingMode.HALF_UP));
        System.out.println("allowed=" + allowed + " disallowed=" + disallowed + " newBasis=" + basis);
    }
}`, options: ['allowed=1000 disallowed=0 newBasis=42.00', 'allowed=0 disallowed=1000 newBasis=58.67', 'allowed=400 disallowed=600 newBasis=52.00', 'allowed=600 disallowed=400 newBasis=48.67'], answer: 2, run: true, expect: 'allowed=400 disallowed=600 newBasis=52.00', explain: 'Only the 60 replaced shares are washed: 60 × 10 = <b>600 disallowed</b>, the other 40 give a usable loss of <b>400</b>. The disallowed 600 is added to the new lot: 42 + 10 = <b>52.00</b> per share, so the loss is postponed, not lost. The old holding period is also added to the new lot’s.' },
    { kind: 'predict', q: 'A 1,000,000 account targets 60/40. Equities rise 20%, bonds fall 2%. What does each band setting do?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal eq = new BigDecimal("600000").multiply(new BigDecimal("1.20"));
        BigDecimal bd = new BigDecimal("400000").multiply(new BigDecimal("0.98"));
        BigDecimal total = eq.add(bd);
        BigDecimal w = eq.multiply(new BigDecimal("100")).divide(total, 2, RoundingMode.HALF_UP);
        BigDecimal drift = w.subtract(new BigDecimal("60"));
        BigDecimal toTarget = eq.subtract(total.multiply(new BigDecimal("0.60")));
        StringBuilder out = new StringBuilder("weight=" + w);
        for (int band : new int[] {3, 5}) {
            boolean trade = drift.abs().compareTo(BigDecimal.valueOf(band)) > 0;
            out.append(" band").append(band).append("=").append(trade ? "sell " + toTarget.setScale(0) : "hold");
        }
        System.out.println(out);
    }
}`, options: ['weight=64.75 band3=sell 47500 band5=hold', 'weight=64.75 band3=sell 52800 band5=hold', 'weight=72.00 band3=sell 120000 band5=sell 120000', 'weight=64.75 band3=sell 52800 band5=sell 52800'], answer: 1, run: true, expect: 'weight=64.75 band3=sell 52800 band5=hold', explain: 'New total 720,000 + 392,000 = 1,112,000, so equities are 64.75%, a drift of 4.75 points. The 3-point band trades: 720,000 − 667,200 = <b>52,800</b>. The 5-point band holds. The target is applied to the <b>new</b> total, which is why the answer is not 120,000.' },
    { kind: 'concept', q: 'A manager must track an index of 9,000 bonds with a $300m fund. What is the sensible approach?', options: ['Buy all 9,000 in index weight', 'Buy only the top 10', 'Sample: hold several hundred bonds that match the index’s duration, sector, rating and yield profile', 'Hold cash and futures only'], answer: 2, explain: 'Full replication works for liquid large-cap equity indexes. Many index bonds cannot be bought in small size or at all. <b>Stratified sampling</b> or optimisation matches the risk characteristics and accepts a small tracking error. See <a href="am-fixed-income.html">fixed income</a>.' },
    { kind: 'concept', q: 'A fund’s active risk comes from two independent sources: stock selection 4% and sector tilts 3%. What is total tracking error?', options: ['5%', '7%', '1%', '3.5%'], answer: 0, explain: 'Independent risks add as squares: √(4² + 3²) = <b>5%</b>. That is why risk budgets are set in variance terms: here selection uses 16/25 = 64% of the budget. Adding a third independent 2% source would raise the total only to about 5.4%.' },
    { kind: 'concept', q: 'Which holding generally belongs in a tax-deferred account rather than a taxable one, other things equal?', options: ['A broad equity index ETF held for decades', 'A tax-exempt municipal bond fund', 'Shares meant as a gift to charity', 'A high-yield bond fund that pays taxable interest every month'], answer: 3, explain: 'This is <b>asset location</b>. Interest is taxed every year as ordinary income in a taxable account, so it benefits most from shelter. Municipal income is generally already free of federal tax, and an index equity ETF realises little until sold.' },
    { kind: 'concept', q: 'A digital adviser wants to add a “highest cost first” lot option. Which design constraint is easy to miss?', options: ['Lots must be sorted by share price', 'The choice of lot must be made and recorded by the time the sale settles, and must match what the custodian or broker reports', 'Only one lot may be sold a day', 'Lots cannot be split'], answer: 1, explain: 'Specific identification needs a timely, documented instruction. If your engine picks lots but the custodian’s default is FIFO, two sets of books disagree on realised gain and the client’s tax form follows the custodian. Send the lot instruction with the order and reconcile closed lots daily.' }
  ],
  interview: [
    { q: 'Strategic versus tactical asset allocation?', a: '<p><b>Strategic</b> is the long-term policy mix that fits the client’s goals and tolerance for loss, for example 60/40, reviewed rarely. <b>Tactical</b> is a bounded, temporary departure based on a view, for example +3 points equities for the quarter. In a system they are separate layers: policy weights, tilt, tilt limits and an expiry. Performance is measured against the strategic mix so the tilt has to prove itself.</p>', lvl: 'core' },
    { q: 'Show me with numbers why diversification works.', a: '<p>60% equities at 16% volatility, 40% bonds at 6%, correlation 0.2. Variance = (0.6 × 16)² + (0.4 × 6)² + 2 × 0.2 × 9.6 × 2.4 = 92.16 + 5.76 + 9.22 = 107.14, so volatility is <b>10.35%</b> against a weighted average of 12%. At correlation 1 it would be exactly 12% and at 0 it would be 9.90%. The gain comes only from imperfect correlation. It reduces risk specific to each asset; it cannot remove risk they share.</p>', fu: 'With many holdings the covariance terms dominate: n assets have n variances but n(n − 1)/2 distinct covariances. That is why factor models are used instead of a raw 3,000 × 3,000 matrix.', lvl: 'core' },
    { q: 'What is mean-variance optimisation and why do practitioners distrust the raw output?', a: '<p>Harry Markowitz’s idea: choose weights that give the lowest variance for each expected return. The set of best portfolios is the <b>efficient frontier</b>. Raw output is unstable because the optimiser loads up on whatever estimates are most wrong in a favourable direction, and between two highly correlated assets a tiny difference in expected return produces a huge long-short position.</p><p>Practical versions: constraints, a penalty for turnover and cost, shrinking the covariance matrix, starting from market-implied returns (Black-Litterman), or avoiding return estimates entirely (minimum variance, equal risk contribution).</p>', lvl: 'deep' },
    { q: 'What constraints does a real portfolio optimiser take?', a: '<ul><li>Weights sum to 1; long-only; min and max per asset, issuer, sector, country.</li><li>Client restrictions and regulatory limits, shared with the <a href="am-order-lifecycle.html">pre-trade compliance</a> engine.</li><li>Tracking error against the benchmark below a limit.</li><li>Turnover and minimum trade size.</li><li>Duration, rating or liquidity targets for bonds.</li><li>Tax: a limit on realised gains.</li></ul><p>Typical form: minimise risk + cost + tax subject to these. It is a quadratic program; “at most 80 names” or round lots make it a mixed-integer problem, which is much slower. Constraints can also conflict: define which are hard and report the infeasible set, do not just fail.</p>', lvl: 'deep' },
    { q: 'What is risk budgeting? What is a tracking-error budget?', a: '<p>Capital is one budget, risk is another. <b>Risk budgeting</b> assigns shares of total variance to assets or strategies and sizes positions to match. <b>Risk parity</b> is the special case of equal shares. A <b>tracking-error budget</b> does the same relative to a benchmark: an active fund allowed 5% might spend 4% on stock selection and 3% on sector tilts, since √(16 + 9) = 5. For an index fund the budget is a few basis points, split between sampling, cash drag, timing and costs.</p>', lvl: 'deep' },
    { q: 'Full replication, sampling, optimisation: how do you run an index fund?', a: '<p><b>Full replication</b>: every constituent at index weight. Simple, lowest tracking error, good for liquid equity indexes. <b>Sampling</b>: divide the index into cells (sector × size, or duration × rating) and hold representatives. <b>Optimised</b>: let a risk model choose the subset. Futures equitise cash. Daily inputs: constituent file, corporate actions, flows, and the provider’s pro-forma file before a rebalance. Many index funds trade at the close on the effective day because the benchmark uses that price.</p>', lvl: 'core' },
    { q: 'Calendar or band rebalancing: which would you build?', a: '<p>Both, as policy. Bands trade when it matters; a calendar check catches accounts with missing data and refreshes targets. Decisions to make explicit: absolute bands (±5 points) or relative (25% of the target weight, better for small holdings); return to target or only to the band edge (less turnover, more frequent trades); minimum trade; use of cash flows first. Judge by drift against cost: turnover of 10% at 10 bp costs 1 bp a year, small, whereas a careless realised gain can cost many times more in a taxable account.</p>', lvl: 'core' },
    { q: 'How do model portfolios, SMAs and overlay managers fit together?', a: '<p>A strategist publishes a model: securities and weights, with a version and an effective time. A platform applies it to thousands of <b>separately managed accounts</b>, where each client owns the securities. In a <b>unified managed account</b> several models are sleeves inside one account. The <b>overlay manager</b> merges the sleeves’ wishes, applies client restrictions, nets trades, manages tax and sends orders. Fairness matters: accounts are traded in a rotation or as blocks so that no group always trades last.</p>', fu: 'How do you process 200,000 accounts after a model change? Partition by account, make each account’s proposal idempotent on (account, model version, valuation date), validate totals and outliers before release, then block orders by security.', lvl: 'deep' },
    { q: 'What does a robo-adviser do, and what stays hard?', a: '<p>Questionnaire → risk score → model of ETFs → automatic rebalancing, dividend investing and sometimes tax-loss harvesting. In the US it is normally run by a registered investment adviser with the same fiduciary duty as a human one. The hard parts are not the optimiser: suitability of the questionnaire, keeping advice explainable, wash sales across accounts, behaviour on volatile days, and freezing trading safely when prices are wrong.</p><p>AI agents add a conversational front end and can explain a proposal or collect missing facts. Keep the calculation, limits and order release in deterministic, tested services, and log what the agent was shown and said.</p>', lvl: 'core' },
    { q: 'Explain tax lots and lot-relief methods.', a: '<p>Every purchase creates a lot with date, quantity and cost basis. A sale must close specific lots. US methods: <b>FIFO</b> (oldest first, the usual default for stocks), <b>specific identification</b> (choose lots; “highest cost” is one policy), and <b>average cost</b> (allowed for mutual fund and certain dividend-reinvestment shares, and often the default for funds). Holding period decides short-term (one year or less) or long-term.</p><p>1,000 shares at 60, 95 and 110; sell 500 at 100: gain 13,000 (FIFO), 5,500 (average) or −2,000 (highest cost). Lots are also reshaped by splits, mergers and transfers: see <a href="am-reference-data.html">corporate actions</a>.</p>', lvl: 'core' },
    { q: 'What is a wash sale? How would you detect it in a system?', a: '<p>If you sell at a loss and buy substantially identical securities within 30 days before or after, the loss on the matched quantity is disallowed and added to the basis of the replacement lot. The law gives no complete list of what is “substantially identical”; the same security clearly is, funds on clearly different indexes are commonly treated as not, and near-identical index funds are a judgement for tax counsel.</p><p>Detection: for each loss sale, search buys in [−30, +30] days for the same taxpayer across accounts, in time order, matching quantities once only. Before trading, run the same query as a pre-check. Because a later purchase can change an earlier result, treat the gain on a sale as provisional for 30 days.</p>', fu: 'Does it cover crypto? The rule’s text covers stock and securities. Bills to extend it to digital assets were moving in Congress in 2026; check the current status.', lvl: 'deep' },
    { q: 'What is direct indexing and why is it a technology product?', a: '<p>Instead of one index fund the client owns, say, 300 of the 500 stocks. Even when the index is up, some stocks are down, so there are losses to harvest that a fund cannot pass out to its investors. The client can also exclude companies. Costs: hundreds of lots per account, many small trades, tracking error from substitutions, and complicated tax records. It became practical with fractional shares, zero-commission trading and automated optimisation. The harvestable losses usually shrink over the years as the portfolio appreciates.</p>', lvl: 'core' },
    { q: 'Why does the household view matter, and what is asset location?', a: '<p>A family may have two workplace plans, two IRAs, a joint taxable account and an account elsewhere. Advice is about the total: allocation, concentration, wash sales and required cash. <b>Account aggregation</b> collects balances from outside institutions through APIs or data aggregators; that data is delayed, incomplete and often lacks tax lots, so mark its source and time and never trade on it blindly.</p><p><b>Asset location</b> puts tax-inefficient assets (taxable bonds, high-turnover funds) in tax-deferred accounts and tax-efficient ones (broad equity ETFs) in taxable accounts, while keeping the household’s overall allocation. Rebalancing inside the tax-deferred account first avoids realised gains. More on plans in <a href="am-distribution-recordkeeping.html">distribution &amp; retirement</a>.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>US federal rules, checked December 2026 from <b>search extracts, not full documents</b>. General education, not tax advice.</p><ul><li><a href="https://www.irs.gov/taxtopics/tc409" target="_blank" rel="noopener">IRS Topic 409, Capital gains and losses</a>: more than one year for long-term.</li><li><a href="https://www.irs.gov/pub/irs-pdf/p550.pdf" target="_blank" rel="noopener">IRS Publication 550</a> and <a href="https://www.investor.gov/introduction-investing/investing-basics/glossary/wash-sales" target="_blank" rel="noopener">Investor.gov: Wash sales</a>: the 30-day test and basis adjustment.</li><li><a href="https://investor.vanguard.com/investor-resources-education/taxes/cost-basis-average-cost" target="_blank" rel="noopener">Vanguard</a> and <a href="https://www.fidelity.com/taxes/tax-topics/capital-gains-cost-basis" target="_blank" rel="noopener">Fidelity</a> on cost-basis methods and defaults.</li><li><a href="https://www.thetaxadviser.com/issues/2026/aug/tax-legislation-for-digital-assets-whats-the-conversation-in-congress/" target="_blank" rel="noopener">The Tax Adviser, August 2026</a>: digital-asset proposals.</li></ul><p>Tax rates and dollar limits change, so none are quoted here; the widget’s rates are illustrations. The portfolio maths was recomputed for this page.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Rebalancer and lot selection (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

record Holding(String symbol, BigDecimal qty, BigDecimal price, BigDecimal target, BigDecimal band) {
    BigDecimal value() { return qty.multiply(price); }
}
record Trade(String symbol, BigDecimal amount) {}                     // + buy, - sell
record TaxLot(long id, LocalDate acquired, BigDecimal qty, BigDecimal unitCost) {}
record Closed(long lotId, BigDecimal qty, BigDecimal gain, boolean longTerm) {}

final class Rebalancer {
    /** Trade only if some asset is outside its band. Then return to target. */
    static List<Trade> propose(List<Holding> hs, BigDecimal minTrade) {
        BigDecimal total = hs.stream().map(Holding::value).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (total.signum() <= 0) return List.of();
        boolean breached = hs.stream().anyMatch(h ->
                h.value().divide(total, 8, RoundingMode.HALF_UP).subtract(h.target()).abs().compareTo(h.band()) > 0);
        if (!breached) return List.of();
        List<Trade> out = new ArrayList<>();
        for (Holding h : hs) {
            BigDecimal amt = total.multiply(h.target()).subtract(h.value()).setScale(2, RoundingMode.DOWN);
            if (amt.abs().compareTo(minTrade) >= 0) out.add(new Trade(h.symbol(), amt));
        }
        out.sort(Comparator.comparing(Trade::amount));                 // sells first: they fund the buys
        return out;
    }
}

/** Lot relief is a policy, not an if-statement in the trade code. */
enum LotMethod {
    FIFO(Comparator.comparing(TaxLot::acquired)),
    HIGHEST_COST(Comparator.comparing(TaxLot::unitCost).reversed().thenComparing(TaxLot::acquired));

    private final Comparator<TaxLot> order;
    LotMethod(Comparator<TaxLot> order) { this.order = order; }

    List<Closed> close(List<TaxLot> lots, BigDecimal qty, BigDecimal price, LocalDate tradeDate) {
        List<Closed> out = new ArrayList<>();
        BigDecimal left = qty;
        for (TaxLot l : lots.stream().sorted(order).toList()) {
            if (left.signum() == 0) break;
            BigDecimal q = left.min(l.qty());
            boolean longTerm = tradeDate.isAfter(l.acquired().plusYears(1));   // more than one year
            out.add(new Closed(l.id(), q, price.subtract(l.unitCost()).multiply(q), longTerm));
            left = left.subtract(q);
        }
        if (left.signum() > 0) throw new IllegalStateException("selling more than held: short by " + left);
        return out;
    }
}`, note: 'The proposal is a pure function of holdings, prices and targets, so the same inputs always give the same trades and a review screen can show it before anything is sent.' },
    { title: 'Lots, drift and wash-sale checks (Postgres)', lang: 'sql', code: `CREATE TABLE account (account_id bigint PRIMARY KEY, household_id bigint NOT NULL, taxpayer_id bigint NOT NULL,
  tax_status text NOT NULL CHECK (tax_status IN ('TAXABLE','DEFERRED','EXEMPT')));
CREATE TABLE tax_lot (
  lot_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES account, security_id bigint NOT NULL,
  acquired date NOT NULL, qty numeric(20,6) NOT NULL CHECK (qty > 0), unit_cost numeric(20,6) NOT NULL,
  wash_adj numeric(20,2) NOT NULL DEFAULT 0            -- disallowed loss added to basis
);
CREATE TABLE lot_close (
  close_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lot_id bigint NOT NULL REFERENCES tax_lot, sold date NOT NULL,
  qty numeric(20,6) NOT NULL, proceeds numeric(20,2) NOT NULL, basis numeric(20,2) NOT NULL,
  method text NOT NULL                                  -- FIFO, SPEC_ID, AVERAGE: evidence of the choice
);
CREATE TABLE model_weight (model_id bigint, version int, security_id bigint, target numeric(7,6) NOT NULL,
  band numeric(7,6) NOT NULL, PRIMARY KEY (model_id, version, security_id));

-- 1. Accounts outside their bands tonight. FULL JOIN: catch holdings not in the model and model lines not held.
WITH pos AS (
  SELECT account_id, security_id, market_value,
         market_value / sum(market_value) OVER (PARTITION BY account_id) AS w
  FROM position_value WHERE as_of = DATE '2026-12-24'
), tgt AS (
  SELECT am.account_id, mw.security_id, mw.target, mw.band
  FROM account_model am JOIN model_weight mw USING (model_id, version)
)
SELECT account_id, security_id, coalesce(w, 0) AS weight, coalesce(target, 0) AS target,
       round((coalesce(w, 0) - coalesce(target, 0)) * 100, 2) AS drift_points
FROM pos FULL JOIN tgt USING (account_id, security_id)
WHERE abs(coalesce(w, 0) - coalesce(target, 0)) > coalesce(band, 0)
ORDER BY account_id, abs(coalesce(w, 0) - coalesce(target, 0)) DESC;

-- 2. Loss sales with a purchase of the same security by the same taxpayer inside the 61-day window.
SELECT c.close_id, c.sold, s.security_id, c.proceeds - c.basis AS loss,
       b.lot_id AS replacement_lot, b.acquired, ba.tax_status AS bought_in
FROM lot_close c
JOIN tax_lot s  ON s.lot_id = c.lot_id
JOIN account sa ON sa.account_id = s.account_id AND sa.tax_status = 'TAXABLE'
JOIN tax_lot b  ON b.security_id = s.security_id AND b.lot_id <> s.lot_id
               AND b.acquired BETWEEN c.sold - 30 AND c.sold + 30
JOIN account ba ON ba.account_id = b.account_id AND ba.taxpayer_id = sa.taxpayer_id
WHERE c.proceeds < c.basis
ORDER BY c.sold, b.acquired;`, note: 'Query 2 finds candidates by exact security. “Substantially identical” needs a maintained mapping table, spouse links, and quantity matching in time order.' }
  ]
});
