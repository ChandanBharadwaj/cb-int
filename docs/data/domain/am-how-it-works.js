IA.register({
  track: 'domain',
  slug: 'am-how-it-works',
  title: 'How asset management works',
  tagline: 'An asset manager invests <b>other people’s money</b> for a fee. It never owns the assets: they sit with a separate custodian. Its revenue is a small percentage of the assets it manages, so the business lives on <b>scale, investment performance and net flows</b>.',
  tldr: {
    problem: 'Developers on the buy side often know their own system (an order screen, a NAV batch, a recordkeeping feed) but cannot say how the firm earns money, why the custodian and the transfer agent are separate companies, or why a mutual fund, an ETF and an institutional mandate behave differently.',
    model: 'Investors pool money in a <b>vehicle</b> (mutual fund, ETF, UCITS, separate account, collective trust). The <b>manager</b> decides what to buy as a <b>fiduciary</b>. A <b>custodian</b> holds the assets, a <b>fund accountant</b> computes the daily value (NAV), a <b>transfer agent</b> records who owns the shares. The manager is paid a fee in <b>basis points of assets under management (AUM)</b>.',
    hook: 'Revenue = <b>AUM × fee rate</b>. AUM moves for two reasons only: <b>market return</b> and <b>net flows</b> (money in minus money out). Every system in the firm either supports one of those or keeps the firm out of trouble.',
    facts: [
      { v: '1 bp = 0.01%', l: 'one basis point. A 45 bp fee on $2 billion is $9 million a year' },
      { v: '1940', l: 'the US Investment Company Act (mutual funds, ETFs) and the Investment Advisers Act (the managers) both date from this year' },
      { v: '4 pm ET', l: 'the time almost all US mutual funds strike their one daily price (NAV); ETFs trade all day on an exchange' }
    ]
  },
  intro: {
    what: 'Asset management (also called investment management, or the <b>buy side</b>) is the business of investing money that belongs to someone else: savers, pension plans, insurers, endowments. The manager chooses the investments and is paid a fee. The <b>sell side</b> (banks and brokers) sells services to the buy side: research, trade execution, market making. A large US manager often also runs a <b>retail brokerage</b> (accounts where people hold funds and stocks) and <b>workplace retirement plans</b> (401(k) recordkeeping), covered in <a href="am-distribution-recordkeeping.html">distribution, transfer agency &amp; retirement</a>.',
    analogy: { icon: '🚌', title: 'A bus company that does not own the passengers’ luggage', text: 'Passengers (investors) buy tickets (fund shares) on a bus (the fund). The driver (portfolio manager) picks the route. The luggage (the securities) is locked in a hold run by a separate company (the custodian). If the bus company goes bankrupt, the luggage is still the passengers’. The company earns a small charge per passenger-mile, so it needs many passengers travelling a long way.' },
    steps: [
      { t: 'Investors put money into a vehicle', d: 'A mutual fund, an ETF, a UCITS fund in Europe, or a separate account for one big client. The vehicle is a legal entity or account that owns the assets. The manager is hired by it under an investment management agreement.' },
      { t: 'The manager invests it within stated rules', d: 'The prospectus (for funds) or the investment guidelines (for mandates) say what is allowed: asset classes, limits, benchmark. The portfolio manager decides, the trading desk executes. See the <a href="am-order-lifecycle.html">order lifecycle</a>.' },
      { t: 'A custodian holds the assets', d: 'Securities and cash are held at a custodian bank in the fund’s name, <b>segregated</b> from the manager’s own assets. The manager can instruct trades but cannot walk away with the assets.' },
      { t: 'The fund is valued and shares are recorded', d: 'A fund accountant computes the <a href="am-nav-fund-accounting.html">net asset value (NAV)</a> per share each business day. The transfer agent keeps the register of who owns how many shares.' },
      { t: 'The manager is paid from the fund', d: 'A management fee, quoted in basis points per year, accrues daily on the fund’s net assets and is paid to the manager, usually monthly. Investors see it as part of the <b>expense ratio</b>: total annual fund costs divided by average net assets.' },
      { t: 'Performance and flows decide what happens next', d: 'Good returns against the benchmark attract inflows; poor returns or high fees cause outflows. <a href="am-performance-risk.html">Performance measurement</a> is therefore a core function, not a report.' }
    ],
    widget: 'am-how-it-works-intro',
    terms: [
      ['AUM', 'Assets under management: the market value of everything the firm manages for clients. The base on which fees are charged.'],
      ['Basis point (bp)', 'One hundredth of one percent. 100 bp = 1%. Fees, yields and tracking differences are quoted in bp.'],
      ['Fiduciary', 'Someone legally bound to act in the client’s best interest: a duty of care (be competent and diligent) and a duty of loyalty (no self-dealing, disclose conflicts).'],
      ['Expense ratio', 'Annual fund operating costs (management fee, administration, custody, distribution fees) as a percentage of average net assets. It is deducted inside the fund, so the investor never gets a bill.'],
      ['Net flows', 'Subscriptions minus redemptions. Positive flows grow AUM without any market help.'],
      ['Mandate / SMA', 'A separately managed account: one client’s assets, held in that client’s own custody account, managed to that client’s guidelines.'],
      ['Active vs passive', 'Active tries to beat a benchmark by choosing securities. Passive (index) tries to match a benchmark at very low cost.'],
      ['Custodian', 'A bank that safekeeps the securities and cash, settles trades and collects income. Independent of the manager.']
    ]
  },
  visual: {
    title: 'Fees, flows and compounding',
    caption: 'Move the sliders. The bars show the fund’s AUM over ten years, driven by market return and net flows. The left panel is the manager’s view (fee revenue per year). The right panel is the investor’s view: what $10,000 grows to with and without the fee. A fee that looks tiny as a yearly percentage compounds into a visible share of the final amount.'
  },
  gotchas: [
    { trap: 'Thinking the asset manager holds the client’s money', why: 'The manager has <b>authority to trade</b>, not possession. Fund assets are held by a custodian under the fund’s name (US: Investment Company Act section 17(f) and the Advisers Act custody rule; UCITS: an independent depositary is mandatory). If the manager fails, the assets are not part of its estate.', fix: 'Model it that way: the manager’s systems hold a <b>record</b> of positions (a book of record) that must be reconciled daily to the custodian, which holds the real thing.' },
    { trap: 'Confusing the fund with the manager', why: 'A US mutual fund is its own legal entity (a corporation or trust) with its own <b>board</b>, and it hires the adviser. The adviser is a different company. Fund assets, fund expenses and fund investors are not the adviser’s assets, expenses or shareholders.', fix: 'Keep two ledgers in your head: the fund’s books (NAV, expenses, shareholders) and the management company’s books (fee revenue, salaries). Fee = expense of the fund, revenue of the manager.' },
    { trap: 'Treating an ETF as a mutual fund with a ticker', why: 'Investors buy and sell ETF shares <b>from each other on an exchange</b> at a market price during the day. Only <b>authorised participants</b> (large broker-dealers) deal with the fund itself, creating or redeeming big blocks (creation units), usually by delivering or receiving the basket of securities in kind. A mutual fund investor always deals with the fund, once a day, at NAV.', fix: 'Different flows, different systems: ETF = basket files, creation/redemption orders, market price vs NAV. Mutual fund = transfer agent orders, cash subscriptions, forward pricing.' },
    { trap: 'Assuming fees are a flat percentage of whatever the client invested', why: 'The fee accrues <b>daily on current net assets</b>, so revenue falls when markets fall even if no client leaves. Many institutional fee schedules are also tiered (for example a lower rate above a size breakpoint), and funds may have fee waivers or expense caps.', fix: 'Compute fees per day on that day’s asset base, with the schedule effective on that date. Store fee schedules with effective dates; never hard-code a rate.' },
    { trap: 'Saying “performance fee” for a US mutual fund', why: 'US registered funds may only pay the adviser a performance-based fee if it is a symmetric <b>fulcrum fee</b>: it goes up for beating the index and down by the same amount for lagging. The asymmetric “2 and 20” style belongs to hedge funds and <a href="am-private-markets.html">private funds</a> sold to qualified clients. UCITS allow performance fees under ESMA guidelines.', fix: 'Name the vehicle before you describe the fee. Most mutual fund and ETF revenue is a plain asset-based fee.' },
    { trap: 'Mixing up the outside parties', why: 'Custodian, fund administrator/accountant, transfer agent and distributor are four different roles. One company may perform several, but they have different data: the custodian knows <b>what the fund holds</b>, the transfer agent knows <b>who holds the fund</b>.', fix: 'In a design discussion, say which side of the fund you are on: the asset side (securities, custodian, NAV) or the liability/shareholder side (investors, transfer agent, distribution).' }
  ],
  scenarios: [
    { title: 'Fee revenue forecast is 6% too high', symptom: 'Finance multiplies year-end AUM by the fee rate and misses actual billed fees by millions.', cause: 'Fees accrue on <b>daily</b> (or average) net assets, not on the closing balance. AUM rose late in the year, so average AUM was well below year-end AUM. Tiered schedules and waivers reduced the effective rate further.', fix: 'Forecast from average daily net assets per fund and share class, apply the schedule and waivers effective on each day, and reconcile the result to the fee accrual in the fund accounting records.' },
    { title: 'A mandate breaches its guidelines after onboarding', symptom: 'A new pension client’s account holds a security type its guidelines forbid. The breach is found weeks later by the client’s consultant.', cause: 'The portfolio was cloned from a model for the pooled fund. The client-specific restrictions in the investment management agreement were never coded into the compliance rule engine, so pre-trade checks passed.', fix: 'Treat guideline coding as part of account opening with a four-eyes sign-off, run post-trade compliance daily against every account, and report and remediate breaches (including compensation where the firm caused a loss). See <a href="am-order-lifecycle.html">pre-trade compliance</a>.' },
    { title: 'Positions do not match the custodian', symptom: 'The manager’s position for a bond is 500,000 higher than the custodian statement for three days.', cause: 'A trade was booked in the order system but its settlement instruction was rejected at the custodian (wrong settlement account). The trade failed to settle and nobody owned the exception.', fix: 'Daily position and cash reconciliation between the investment book of record and the custodian, with breaks aged, assigned and escalated. The break is the signal; the fix is repairing the instruction and settling. See <a href="bank-trade-lifecycle.html">the trade lifecycle</a>.' },
    { title: 'ETF trades at a 1.5% premium', symptom: 'On a volatile day an international ETF’s market price is well above its NAV and the press asks why.', cause: 'The underlying markets were closed, so NAV used stale local closing prices while the ETF price reflected new information. Creation by authorised participants was also expensive because the underlying could not be bought.', fix: 'Nothing is broken: explain premium/discount and the role of the arbitrage mechanism. Publish the indicative value and premium/discount data. See <a href="am-nav-fund-accounting.html">NAV vs market price</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A $2 billion fund charges a 45 bp management fee. What are the annual fee and one day’s accrual (365-day basis)?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal aum = new BigDecimal("2000000000");      // $2bn fund
        BigDecimal feeBps = new BigDecimal("45");           // 0.45% a year
        BigDecimal annual = aum.multiply(feeBps).divide(new BigDecimal("10000"));
        BigDecimal daily = annual.divide(new BigDecimal("365"), 2, RoundingMode.HALF_UP);
        System.out.println(annual.toPlainString() + " " + daily);
    }
}`, options: ['90000000 246575.34', '9000000 24657.53', '900000 2465.75', '9000000 25000.00'], answer: 1, run: true, expect: '9000000 24657.53', explain: '45 bp = 0.45% = 45/10,000. $2,000,000,000 × 45 / 10,000 = <b>$9,000,000</b> a year. Divided by 365 that is <b>$24,657.53</b> a day, which is what the fund accountant accrues as an expense in each day’s NAV.' },
    { kind: 'predict', q: '$10,000 grows at 7% a year before fees for 10 years. Compare a 0.05% index fund with a 1.00% active fund. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal grow(String feePct) {
        BigDecimal v = new BigDecimal("10000");
        BigDecimal gross = new BigDecimal("0.07");
        BigDecimal net = gross.subtract(new BigDecimal(feePct).movePointLeft(2));
        for (int y = 0; y < 10; y++) v = v.multiply(BigDecimal.ONE.add(net));
        return v.setScale(0, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        BigDecimal cheap = grow("0.05");   // index fund
        BigDecimal dear = grow("1.00");    // expensive active fund
        System.out.println(cheap + " " + dear + " " + cheap.subtract(dear));
    }
}`, options: ['19580 17908 1672', '19672 18672 1000', '19580 18580 1000', '19672 17908 1764'], answer: 0, run: true, expect: '19580 17908 1672', explain: 'Net returns are 6.95% and 6.00%. 10,000 × 1.0695<sup>10</sup> ≈ <b>19,580</b>; 10,000 × 1.06<sup>10</sup> ≈ <b>17,908</b>. The 0.95% yearly fee gap costs <b>$1,672</b>, about 17% of the original investment, because each year’s fee also removes the future growth on that fee.' },
    { kind: 'concept', q: 'An asset manager becomes insolvent. What happens to the securities held by its mutual funds?', options: ['They are sold to pay the manager’s creditors', 'Nothing: they belong to the funds and are held at the custodian, separate from the manager', 'They are frozen until the SEC distributes them pro-rata to all the manager’s clients', 'They transfer to the transfer agent'], answer: 1, explain: 'The fund is a separate legal entity and its assets are held by a custodian in the fund’s name. The manager only has trading authority. The fund board can appoint a new adviser.' },
    { kind: 'concept', q: 'Who can create or redeem ETF shares directly with the ETF?', options: ['Any investor with a brokerage account', 'Only authorised participants, in large blocks called creation units', 'Only the transfer agent', 'Only the exchange'], answer: 1, explain: 'Authorised participants (APs) deliver the basket of securities (or cash) to the fund and receive a creation unit of ETF shares, or the reverse. Their arbitrage keeps the market price near NAV. Everyone else trades existing shares on the exchange.' },
    { kind: 'concept', q: 'A fund’s AUM is $1.00bn at the start of the year. The market return is +10% and net flows are −$150m (assume flows at year end). What is year-end AUM?', options: ['$0.95bn', '$1.10bn', '$0.935bn', '$1.25bn'], answer: 0, explain: '$1.00bn × 1.10 = $1.10bn, minus $0.15bn of net redemptions = <b>$0.95bn</b>. AUM fell although performance was good: flows matter as much as markets.' },
    { kind: 'concept', q: 'Which party knows the names of a mutual fund’s individual shareholders (for directly held accounts)?', options: ['The custodian', 'The portfolio manager', 'The transfer agent', 'The index provider'], answer: 2, explain: 'The transfer agent keeps the shareholder register and processes purchases and redemptions. The custodian holds the fund’s portfolio. Neither the PM nor the custodian needs to know who the investors are.' },
    { kind: 'concept', q: 'Which statement about a separately managed account (SMA) is true?', options: ['The client owns units of a pooled fund', 'The client owns the securities directly in its own custody account and can set its own guidelines', 'It must strike a NAV at 4 pm ET', 'It is regulated as an investment company under the 1940 Act'], answer: 1, explain: 'In an SMA or institutional mandate the client’s assets are not pooled. The manager is hired as adviser on the client’s own account, so guidelines, restrictions, tax treatment and reporting are client-specific.' }
  ],
  interview: [
    { q: 'Explain in one minute what an asset manager does and how it makes money.', a: '<p>It invests money for clients as a fiduciary: retail investors through funds, institutions through funds or separate mandates. It does not hold the assets; a custodian does. Revenue is mostly an <b>asset-based fee</b>: a number of basis points per year on assets under management, accrued daily. So revenue is driven by AUM, and AUM is driven by market returns and net flows. Costs are mostly people and technology and do not rise in proportion to AUM, which is why scale matters so much.</p>', lvl: 'core' },
    { q: 'Buy side vs sell side?', a: '<p>The <b>buy side</b> manages portfolios and buys investment services: asset managers, pension funds, insurers, hedge funds. The <b>sell side</b> sells those services: broker-dealers and investment banks that execute trades, make markets, publish research and underwrite new issues. A buy-side trader sends an order; a sell-side broker executes it. The sell-side view of the same trade is in <a href="bank-trade-lifecycle.html">securities trade lifecycle</a>.</p>', lvl: 'core' },
    { q: 'Mutual fund vs ETF: what are the real differences?', a: '<ul><li><b>Dealing</b>: mutual fund investors transact with the fund once a day at NAV (forward pricing). ETF investors trade with each other on exchange at a market price all day.</li><li><b>Primary market</b>: ETF shares are created and redeemed only by authorised participants in creation units, usually in kind.</li><li><b>Tax (US)</b>: in-kind redemptions let ETFs remove low-cost-basis securities without realising gains, so they usually distribute fewer capital gains.</li><li><b>Records</b>: mutual fund shareholders sit on the transfer agent’s register (or inside an intermediary’s omnibus account); ETF shares are held through brokers like any stock.</li></ul>', fu: 'What keeps the ETF price close to NAV? AP arbitrage: if the price is above NAV, APs buy the basket, create shares and sell them.', lvl: 'core' },
    { q: 'What is a UCITS and why does it come up at a US manager?', a: '<p>UCITS (Undertakings for Collective Investment in Transferable Securities) is the EU framework for retail funds: rules on eligible assets, diversification (the 5/10/40 rule), liquidity, an independent depositary and a passport to sell across EU countries. US managers use Irish or Luxembourg UCITS to reach investors outside the US, because US mutual funds are generally not sold abroad. The national regulator authorises the fund (the Central Bank of Ireland, the CSSF in Luxembourg); ESMA coordinates at EU level.</p>', lvl: 'core' },
    { q: 'Who are the external service providers of a fund and what does each hold?', a: '<ul><li><b>Custodian</b>: the securities and cash; settles trades, collects income, processes corporate actions.</li><li><b>Fund administrator / fund accountant</b>: the accounting book of record; computes NAV.</li><li><b>Transfer agent</b>: the shareholder register; processes subscriptions and redemptions.</li><li><b>Distributor</b>: a broker-dealer that sells the shares and holds dealer agreements with platforms.</li><li><b>Auditor</b>: audits the fund’s annual financial statements.</li><li><b>Fund board</b>: oversees the fund for shareholders, approves the advisory contract and fees.</li></ul>', lvl: 'core' },
    { q: 'What does fiduciary duty mean in practice for system design?', a: '<p>The duty of care and loyalty turns into concrete controls: <b>best execution</b> (evidence of how orders were routed), <b>fair allocation</b> of trades across client accounts, <b>guideline compliance</b> checks before and after trading, <b>personal trading</b> and restricted-list controls, accurate <b>valuation</b>, and an <b>audit trail</b> of who decided what and when. US advisers must keep books and records for years and produce them to the SEC on examination, so systems are built append-only with effective dating.</p>', lvl: 'deep' },
    { q: 'Which regulators matter for a US manager with brokerage and retirement businesses?', a: '<p>The <b>SEC</b> regulates the funds (Investment Company Act of 1940), the advisers (Investment Advisers Act of 1940) and securities markets. <b>FINRA</b>, a self-regulatory organisation, oversees broker-dealers, including the fund distributor and the retail brokerage. The <b>Department of Labor</b> enforces ERISA for workplace retirement plans. Bank regulators cover collective investment trusts, which are run by a bank or trust company. Outside the US: the national regulator of each fund domicile, with ESMA setting EU-level rules. The main filings are in <a href="am-regulatory-stewardship.html">regulatory reporting &amp; stewardship</a>.</p>', lvl: 'core' },
    { q: 'Active vs passive: what changes operationally?', a: '<p>An <b>index fund</b> must track a benchmark: it needs daily index constituent and weight files, trades at index rebalances and on flows, and is judged on tracking difference in basis points. An <b>active fund</b> needs research, a decision process and richer attribution. Fees differ by an order of magnitude, so passive needs extreme scale and automation. Both run the same downstream plumbing: orders, compliance, settlement, NAV.</p>', lvl: 'core' },
    { q: 'What is a collective investment trust (CIT) and how is it different from a mutual fund?', a: '<p>A CIT is a pooled vehicle maintained by a <b>bank or trust company</b> and offered only to qualified retirement plans. It is not registered under the 1940 Act, so it has no prospectus or fund board and is overseen by banking regulators and ERISA rules. It is usually cheaper and can be priced per plan. Large 401(k) plans often use CIT versions of target-date strategies.</p>', lvl: 'deep' },
    { q: 'What is a target-date fund?', a: '<p>A fund of funds named for a retirement year (2050, 2055). It holds mostly equities when the date is far away and moves gradually into bonds and cash along a published <b>glide path</b>. It is the most common default investment in US workplace plans, where it qualifies as a <a href="am-distribution-recordkeeping.html">QDIA</a>. Operationally it generates large, predictable flows into the underlying funds.</p>', lvl: 'core' },
    { q: 'Why do scale and flows matter so much in this business?', a: '<p>Revenue is proportional to AUM but most costs are fixed: a portfolio team, a NAV process and a trading platform cost about the same for $1bn as for $10bn. So margins widen with scale, which lets large firms cut fees, which attracts more flows. For passive products the effect is extreme. That is also why outflows hurt twice: revenue falls while costs stay.</p>', fu: 'Is there a limit? Yes for active strategies: capacity. A small-cap fund that gets too big cannot trade without moving prices, so managers close funds to new money.', lvl: 'deep' },
    { q: 'How would you model “who owns what” across funds, mandates and investors?', a: '<p>Two separate ownership graphs. <b>Asset side</b>: a portfolio (fund or account) holds positions in instruments, proven by the custodian. <b>Shareholder side</b>: an investor account holds shares of a fund share class, proven by the transfer agent. They meet only at the fund: total shares outstanding × NAV per share = net assets. Keep legal entity, portfolio, share class and account as different entities with their own identifiers and effective dates.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Core entities (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;

// The vehicle decides the rules: how it is priced, who can deal with it, which regulator.
sealed interface Vehicle permits MutualFund, Etf, UcitsFund, SeparateAccount, CollectiveTrust {
    String portfolioId();          // asset side: what it holds
    String custodianAccount();     // where the assets actually are
}
record MutualFund(String portfolioId, String custodianAccount, String transferAgentId) implements Vehicle {}
record Etf(String portfolioId, String custodianAccount, int creationUnitShares) implements Vehicle {}
record UcitsFund(String portfolioId, String custodianAccount, String domicile, String depositary) implements Vehicle {}
record SeparateAccount(String portfolioId, String custodianAccount, String clientLei) implements Vehicle {}
record CollectiveTrust(String portfolioId, String custodianAccount, String trusteeBank) implements Vehicle {}

// Fees are a schedule with effective dates and tiers, never a constant.
record FeeTier(BigDecimal aumFrom, BigDecimal bps) {}
record FeeSchedule(String portfolioId, LocalDate effectiveFrom, java.util.List<FeeTier> tiers) {
    /** Daily accrual on today's net assets: each slice of assets pays its own tier's rate. */
    BigDecimal dailyAccrual(BigDecimal netAssets, int daysInYear) {
        BigDecimal annual = BigDecimal.ZERO;
        for (int i = 0; i < tiers.size(); i++) {
            BigDecimal from = tiers.get(i).aumFrom();
            BigDecimal to = i + 1 < tiers.size() ? tiers.get(i + 1).aumFrom() : netAssets;
            BigDecimal slice = netAssets.min(to).subtract(from).max(BigDecimal.ZERO);
            annual = annual.add(slice.multiply(tiers.get(i).bps()).movePointLeft(4));
        }
        return annual.divide(BigDecimal.valueOf(daysInYear), 2, java.math.RoundingMode.HALF_UP);
    }
}`, note: 'A sealed interface makes “which vehicle is this?” an exhaustive switch. The fee calculation uses BigDecimal and a tiered schedule: 50 bp on the first $1bn and 40 bp above is a typical institutional shape.' },
    { title: 'AUM, flows and fee revenue (SQL)', lang: 'sql', code: `-- One row per portfolio per business day, written by the NAV process.
CREATE TABLE daily_net_assets (
  portfolio_id   text    NOT NULL,
  nav_date       date    NOT NULL,
  net_assets     numeric(20,2) NOT NULL,
  subscriptions  numeric(20,2) NOT NULL DEFAULT 0,
  redemptions    numeric(20,2) NOT NULL DEFAULT 0,
  mgmt_fee_accr  numeric(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (portfolio_id, nav_date)
);

-- Year summary: closing AUM, net flows, the market effect by difference, and the effective fee rate.
WITH y AS (
  SELECT portfolio_id,
         (array_agg(net_assets ORDER BY nav_date))[1]      AS aum_open,
         (array_agg(net_assets ORDER BY nav_date DESC))[1] AS aum_close,
         sum(subscriptions - redemptions)                  AS net_flows,
         avg(net_assets)                                   AS avg_aum,
         sum(mgmt_fee_accr)                                AS fee_revenue
  FROM daily_net_assets
  WHERE nav_date >= DATE '2026-01-01' AND nav_date < DATE '2027-01-01'
  GROUP BY portfolio_id
)
SELECT portfolio_id, aum_open, aum_close, net_flows,
       aum_close - aum_open - net_flows                 AS market_effect,
       round(fee_revenue / avg_aum * 10000, 1)          AS effective_fee_bps
FROM y
ORDER BY fee_revenue DESC;`, note: 'Change in AUM = net flows + market effect. The effective fee in bp is revenue over <b>average</b> AUM, which is how the business is actually analysed.' }
  ]
});
