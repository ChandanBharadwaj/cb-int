IA.register({
  track: 'domain',
  slug: 'bank-wealth-management',
  title: 'Wealth management',
  tagline: 'Wealth management is looking after rich people’s money as a service: <b>advice, portfolios, lending and custody</b> around one client relationship. The key question in every process and every system is <b>who decides</b> (the client or the bank) and whether the bank can prove the decision was <b>suitable</b> for that client.',
  tldr: {
    problem: 'From outside, wealth management looks like “a brokerage account with a nicer lounge”. Then you meet mandates, suitability rules, house views, Lombard loans, booking centres and cross-border restrictions, and cannot see how they fit together or why the systems are so careful.',
    model: 'A <b>client</b> (often a household or family with several legal owners) is served by an <b>advisor</b>. Each portfolio runs under a <b>mandate</b>: execution-only (client decides), advisory (bank recommends, client decides) or discretionary (bank decides within an agreed strategy). A <b>risk profile</b> limits what is suitable. The bank earns fees on assets, transactions and loans.',
    hook: 'For any feature ask: “<b>who made the investment decision, and what did the bank have to check before it?</b>” Execution-only: little. Advisory: suitability of each recommendation. Discretionary: suitability of the strategy and staying inside it every day.',
    facts: [
      { v: '3 mandates', l: 'execution-only, advisory, discretionary: the decision moves from the client to the bank, and the bank’s duty of care grows with it' },
      { v: '1 bp', l: 'one basis point = 0.01%. A 1% fee is 100 bp: 10,000 a year on a 1,000,000 portfolio' },
      { v: 'loan ≤ lending value', l: 'the Lombard rule: lending value = market value × (1 − haircut) per asset; if the loan exceeds it, a margin call follows' }
    ]
  },
  intro: {
    what: 'A wealth manager helps wealthy private clients invest, borrow, plan (retirement, succession, taxes) and keep their assets safe. The bank holds the client’s cash and securities in custody, gives advice or manages the portfolio, executes trades, lends against the portfolio and reports on all of it. The trades themselves follow the normal <a href="bank-trade-lifecycle.html">securities trade lifecycle</a>.',
    analogy: { icon: '🧭', title: 'Three ways to travel', text: 'Execution-only is renting a car: you choose the route, the company only hands you the keys. Advisory is hiring a guide who suggests routes while you still drive. Discretionary is taking a chauffeur: you agree the destination and the comfort level, and the driver makes every turn. The more the driver decides, the more the driver is responsible.' },
    steps: [
      { t: 'Onboarding', d: 'The bank identifies the client and the beneficial owners, checks the source of wealth, screens for sanctions and politically exposed persons, and records tax residency. See <a href="sanc-kyc-aml.html">KYC, AML & due diligence</a>. Only then is an account opened.' },
      { t: 'Risk profile', d: 'A questionnaire captures knowledge and experience, financial situation, investment goals and horizon, and how much loss the client can bear (<b>risk capacity</b>) and is willing to bear (<b>risk tolerance</b>). The result is a profile such as “balanced”.' },
      { t: 'Mandate and strategy', d: 'The client signs a mandate type and an investment strategy that fits the profile, for example 45% equities, 40% bonds, 10% alternatives, 5% cash, with a reference currency and any restrictions.' },
      { t: 'Investing', d: 'The Chief Investment Office (CIO) publishes a house view. It becomes a strategic asset allocation and <b>model portfolios</b>. Discretionary portfolios are aligned to their model; advisory clients get proposals based on it.' },
      { t: 'Monitoring', d: 'Markets move portfolios away from their targets (<b>drift</b>). The bank rebalances, checks that each portfolio stays within its risk profile and restrictions, and watches pledged collateral against any loan.' },
      { t: 'Reporting and fees', d: 'Clients get statements, performance and cost reports. Fees are charged: a percentage of assets, custody, transaction commissions, and interest on loans.' }
    ],
    widget: 'bank-wealth-management-intro',
    terms: [
      ['HNW / UHNW', 'High / ultra-high net worth. Commonly used thresholds are about 1 million and 30 million USD of investable assets, but each bank defines its own segments.'],
      ['relationship manager / client advisor', 'The person who owns the client relationship, gives advice within the rules and coordinates specialists.'],
      ['AUM', 'Assets under management: the client assets the bank manages or advises on. The base for most fees.'],
      ['suitability', 'The duty to recommend or manage only what fits the client’s knowledge, financial situation, objectives and risk profile.'],
      ['SAA', 'Strategic asset allocation: the long-term target weights per asset class for a strategy.'],
      ['Lombard loan', 'A loan secured by a pledged portfolio of liquid assets.'],
      ['retrocession', 'A payment from a product provider (such as a fund manager) to the distributor that sold the product. Also called trailer fee or inducement.'],
      ['booking centre', 'The legal entity and country in which the client’s account and assets are booked. It decides which law, regulator and systems apply.']
    ]
  },
  visual: {
    title: 'Lombard loan: lending value, margin call, close-out',
    caption: 'Set the pledged portfolio and the loan. Each asset class has a haircut, so only part of its market value counts as lending value. Then pull the market-drop slider (it hits equities and the single stock): lending value shrinks while the loan stays the same. When the loan exceeds the lending value the client gets a margin call; if it exceeds it by more than 10% the bank may sell collateral. Haircuts and thresholds are illustrative; real ones are set per bank and per security.'
  },
  gotchas: [
    { trap: 'Treating advisory like discretionary', why: 'In an advisory mandate the client must approve each transaction. An advisor who trades first and informs later has acted without authority; the bank carries the loss and has a regulatory problem.', fix: 'The order workflow must store, per order, the mandate type and evidence of the client’s instruction (recorded call, signed or electronically accepted proposal) before execution.' },
    { trap: 'Risk profile captured once and never used', why: 'Suitability is not a form at onboarding. Each recommendation, and every discretionary portfolio continuously, must fit the current profile. Profiles go stale when the client’s life changes.', fix: 'Run suitability checks as code at proposal and order time (product risk vs profile, concentration, knowledge and experience), store the result with the order, and trigger periodic profile reviews.' },
    { trap: 'Modelling the client as one person with one account', why: 'Reality: a couple with a joint account, a holding company, a trust, children with powers of attorney, several portfolios with different mandates and currencies, in two booking centres.', fix: 'Separate <b>party</b>, <b>role</b> (account holder, beneficial owner, authorised signatory, power of attorney), <b>relationship / household</b>, <b>portfolio</b> and <b>account</b>. Permissions and reporting follow roles.' },
    { trap: 'Lending value computed on stale prices or ignoring concentration', why: 'Collateral is revalued constantly. A portfolio that is 80% one stock is far riskier than its asset class suggests: when that stock falls there may be no buyers at the screen price.', fix: 'Revalue collateral at least daily (intraday in stress), apply haircuts per security plus concentration, liquidity and currency-mismatch add-ons, and alert before the limit is reached, not after.' },
    { trap: 'Ignoring cross-border rules', why: 'What an advisor may do depends on the client’s country of domicile as well as the bank’s: whether they may contact the client, give advice there, offer a given product. Breaches have led to large penalties in the past.', fix: 'Encode the country rules as data (client domicile × service × product × location of the advisor) and enforce them in advisory tools, product shelves and travel approval.' },
    { trap: 'Hidden conflicts in product selection', why: 'If the bank earns a retrocession on fund A and nothing on fund B, advice is conflicted. Many jurisdictions therefore ban or restrict keeping such payments, especially for discretionary management and independent advice.', fix: 'Record inducements per product, disclose them, pass them on where required, and prefer retrocession-free share classes in discretionary mandates. Cost reports must show product costs and third-party payments.' },
    { trap: 'Reporting performance without saying which kind', why: 'A time-weighted return shows how the manager invested; a money-weighted return shows the client’s own experience, including the timing of deposits and withdrawals. They can differ in sign.', fix: 'State the method, show performance net of fees, and compare with the agreed benchmark. Details in <a href="am-performance-risk.html">Performance, benchmarks & risk</a>.' }
  ],
  scenarios: [
    { title: 'Margin calls on a Monday after a market fall', symptom: 'Equity markets fall 12% over two days. On Monday morning hundreds of Lombard clients are over their lending value. Advisors learn of it from an overnight report, some clients cannot be reached, and prices keep falling.', cause: 'Collateral monitoring ran as an end-of-day batch on the previous day’s closing prices, with no early-warning level. Several portfolios were concentrated in a few stocks, with haircuts that were too low.', fix: 'Intraday revaluation in volatile markets, a warning threshold before the margin-call level, automatic notifications to advisor and client with the amount to cure and the deadline, and a documented close-out process. Review haircuts for concentrated and volatile positions.', fixCode: `-- Clients whose loan uses more than 90% of lending value, worst first
SELECT f.facility_id, f.client_id, f.drawn_amount,
       coalesce(sum(h.market_value * (1 - h.haircut)), 0)             AS lending_value,
       round(100 * f.drawn_amount
             / nullif(sum(h.market_value * (1 - h.haircut)), 0), 1)  AS utilisation_pct
FROM   credit_facility f
LEFT   JOIN pledged_holding_valued h USING (facility_id)          -- keep loans with no collateral left
GROUP  BY f.facility_id, f.client_id, f.drawn_amount
HAVING f.drawn_amount > 0.90 * coalesce(sum(h.market_value * (1 - h.haircut)), 0)
ORDER  BY utilisation_pct DESC;`, lang: 'sql' },
    { title: 'Unsuitable product sold in an advisory mandate', symptom: 'A client with a “conservative” profile complains about a large loss on a <a href="bank-fx-rates-derivatives.html">structured product</a>. The file contains the trade but no record of why it was recommended.', cause: 'The advisor recommended the product in a phone call. The advisory tool allowed the order because the suitability check was a warning that could be clicked away, and no suitability statement was produced.', fix: 'Make the check blocking, or require a documented and approved override: product risk class vs client profile, knowledge and experience for the product type, concentration after the trade. Generate and store the suitability report and the product’s key information document with the order. Monitor overrides per advisor as a control.' },
    { title: 'A model change causes thousands of unintended trades', symptom: 'After the CIO lowers the equity weight by 2 percentage points, the rebalancing run creates orders in almost every discretionary portfolio, including tiny orders that cost more in fees than they are worth and sales that trigger taxes.', cause: 'Rebalancing aligned every portfolio exactly to the model with no tolerance bands, minimum trade size, cash-flow awareness or client restrictions.', fix: 'Rebalance only positions outside a tolerance band, enforce minimum order sizes, use pending cash flows first, respect restrictions and tax lots, simulate before release, and require four-eyes approval of the bulk run. Aggregate the orders into block trades and allocate fairly (same average price for all).' },
    { title: 'Fee calculation charged on the wrong asset base', symptom: 'Internal audit finds that the all-in fee was charged on gross assets including the amount financed by the Lombard loan and on products that already carry an embedded bank fee, contrary to some clients’ contracts.', cause: 'The fee engine used “total position value” from the custody system. Contract-level exclusions lived in a document, not in data.', fix: 'Model the fee agreement as data: base (gross or net of loans), included and excluded asset types, tiers, minimums, valuation frequency. Recalculate, refund with interest by correcting postings, and add a reconciliation of charged fees against an independent recalculation.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A client pledges bonds (400,000, haircut 20%), an equity fund (500,000, haircut 40%) and one stock (100,000, haircut 60%) for a Lombard loan of 600,000. Equities and the stock then fall 25%. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public class Main {
    record Holding(String name, String marketValue, String haircut, boolean equityLike) {}

    static BigDecimal lendingValue(List<Holding> pf, String drop) {
        BigDecimal lv = BigDecimal.ZERO;
        for (Holding h : pf) {
            BigDecimal mv = new BigDecimal(h.marketValue());
            if (h.equityLike()) mv = mv.multiply(BigDecimal.ONE.subtract(new BigDecimal(drop)));
            lv = lv.add(mv.multiply(BigDecimal.ONE.subtract(new BigDecimal(h.haircut()))));
        }
        return lv.setScale(0, RoundingMode.DOWN);
    }
    public static void main(String[] a) {
        List<Holding> pf = List.of(new Holding("bonds", "400000", "0.20", false),
            new Holding("equity fund", "500000", "0.40", true), new Holding("single stock", "100000", "0.60", true));
        BigDecimal loan = new BigDecimal("600000");
        BigDecimal before = lendingValue(pf, "0"), after = lendingValue(pf, "0.25");
        BigDecimal shortfall = loan.subtract(after);
        System.out.println(before + " " + after + " "
            + (shortfall.signum() > 0 ? "MARGIN_CALL " + shortfall : "OK"));
    }
}`, options: ['1000000 850000 OK', '660000 575000 MARGIN_CALL 25000', '660000 495000 MARGIN_CALL 105000', '660000 575000 OK'], answer: 1, run: true, expect: '660000 575000 MARGIN_CALL 25000', explain: 'Before: 320,000 + 300,000 + 40,000 = <b>660,000</b> of lending value, so a 600,000 loan is covered. After the fall: 320,000 + 225,000 + 30,000 = <b>575,000</b>. The loan is unchanged, so the client is 25,000 short. Cure: repay 25,000, or pledge more assets, for example 31,250 of bonds (31,250 × 80% = 25,000).' },
    { kind: 'predict', q: 'A strategy targets 60% equities and 40% bonds, with rebalancing when drift exceeds 5 percentage points. After a rally the portfolio holds 720 of equities and 330 of bonds. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal equities = new BigDecimal("720"), bonds = new BigDecimal("330");
        BigDecimal target = new BigDecimal("0.60"), band = new BigDecimal("5");
        BigDecimal total = equities.add(bonds);
        BigDecimal weightPct = equities.multiply(new BigDecimal("100")).divide(total, 2, RoundingMode.HALF_UP);
        BigDecimal drift = weightPct.subtract(target.multiply(new BigDecimal("100")));
        BigDecimal trade = total.multiply(target).subtract(equities);      // + buy, - sell
        String action = drift.abs().compareTo(band) <= 0 ? "HOLD"
            : (trade.signum() < 0 ? "SELL " : "BUY ") + trade.abs().setScale(2, RoundingMode.HALF_UP);
        System.out.println(weightPct + "% drift=" + drift + " " + action);
    }
}`, options: ['68.57% drift=8.57 SELL 90.00', '68.57% drift=8.57 HOLD', '72.00% drift=12.00 SELL 120.00', '68.57% drift=8.57 SELL 60.00'], answer: 0, run: true, expect: '68.57% drift=8.57 SELL 90.00', explain: 'Total 1,050. Equities are 720 / 1,050 = <b>68.57%</b>, 8.57 points above target and outside the 5-point band. Target value is 60% × 1,050 = 630, so <b>sell 90</b> of equities and buy 90 of bonds. Inside the band nothing would be traded, which saves costs.' },
    { kind: 'predict', q: 'An all-in fee is tiered: 1.00% a year on the first 1,000,000 and 0.80% above. It is charged quarterly. The portfolio is 2,500,000. What are the annual fee, the quarterly fee and the effective rate?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal aum = new BigDecimal("2500000"), tier = new BigDecimal("1000000");
        BigDecimal first = aum.min(tier).multiply(new BigDecimal("0.0100"));
        BigDecimal rest = aum.subtract(tier).max(BigDecimal.ZERO).multiply(new BigDecimal("0.0080"));
        BigDecimal annual = first.add(rest).setScale(2, RoundingMode.HALF_UP);
        BigDecimal quarterly = annual.divide(new BigDecimal("4"), 2, RoundingMode.HALF_UP);
        BigDecimal effective = annual.multiply(new BigDecimal("100")).divide(aum, 2, RoundingMode.HALF_UP);
        System.out.println(annual + " " + quarterly + " " + effective + "%");
    }
}`, options: ['25000.00 6250.00 1.00%', '20000.00 5000.00 0.80%', '22000.00 5500.00 0.88%', '22500.00 5625.00 0.90%'], answer: 2, run: true, expect: '22000.00 5500.00 0.88%', explain: 'Tiers apply to slices, not to the whole amount: 1,000,000 × 1.00% = 10,000 plus 1,500,000 × 0.80% = 12,000. Annual <b>22,000</b>, quarterly <b>5,500</b>, effective rate <b>0.88%</b> (88 basis points).' },
    { kind: 'concept', q: 'In which mandate does the bank make the investment decisions without asking the client each time?', options: ['Execution-only', 'Advisory', 'Discretionary', 'Custody-only'], answer: 2, explain: 'In a discretionary mandate the client delegates decisions within an agreed strategy and restrictions. In advisory the bank recommends and the client decides; in execution-only the client decides alone.' },
    { kind: 'concept', q: 'A client with an advisory mandate calls and insists on buying a complex product the advisor did not recommend and considers too risky for the profile. What is the sound handling?', options: ['Refuse all such orders in every case', 'Execute silently', 'Warn the client that it does not fit the profile, document the warning and that the order is at the client’s own initiative, then follow the bank’s policy (execute or decline)', 'Change the risk profile to match the order'], answer: 2, explain: 'An unsolicited order is not a recommendation, but for complex products the bank must still assess appropriateness (the client’s knowledge and experience) and warn. Evidence of the warning matters. Quietly raising the profile to make an order fit is misconduct.' },
    { kind: 'concept', q: 'Why do haircuts differ between a government bond and a single small-cap stock?', options: ['Bonds pay coupons', 'The haircut covers how far the price could fall, and how hard the asset is to sell, before the bank can liquidate it', 'Stocks are illegal as collateral', 'Regulators fix one haircut per asset class worldwide'], answer: 1, explain: 'The haircut is a buffer for price volatility, liquidity and concentration over the time the bank would need to sell. A stable, liquid bond needs a small buffer; a volatile, thinly traded stock needs a large one, or gets no lending value.' },
    { kind: 'concept', q: 'What is the main objection to retrocessions kept by the bank?', options: ['They are paid in a foreign currency', 'They create a conflict of interest: the bank may prefer products that pay it more over products that suit the client', 'They reduce the fund’s performance fee', 'They are a form of interest'], answer: 1, explain: 'That conflict is why the EU’s MiFID II bans keeping them for independent advice and portfolio management, the UK banned adviser commission on retail investment advice in 2013, and Swiss law treats them as owed to the client unless the client was properly informed and waived them.' },
    { kind: 'concept', q: 'What does the CIO house view feed into?', options: ['The client’s KYC file', 'Strategic and tactical asset allocation, model portfolios and investment proposals', 'The payment cut-off times', 'The general ledger'], answer: 1, explain: 'The house view (expected returns and risks per asset class, tactical tilts) becomes model portfolios per strategy and currency. Discretionary portfolios follow them; advisory proposals are measured against them.' }
  ],
  interview: [
    { q: 'What is wealth management and how does the bank earn from it?', a: '<p>Advice, investment management, lending and custody for wealthy private clients, organised around a long-term relationship. Revenue: <b>recurring fees</b> as basis points on assets (mandate and custody fees), <b>transaction revenue</b> (commissions, FX margins, product fees), and <b>net interest income</b> on deposits and Lombard or mortgage loans. It is attractive for banks because it uses little capital compared with lending or trading and the fees are relatively stable.</p>', lvl: 'core' },
    { q: 'Explain the three mandate types and who decides in each.', a: '<ul><li><b>Execution-only</b>: the client decides and gives orders; the bank executes and holds the assets. No advice. For complex products the bank checks appropriateness.</li><li><b>Advisory</b>: the bank recommends, the client decides each trade. Every recommendation must be suitable. Variants range from advice on request to continuous portfolio monitoring.</li><li><b>Discretionary</b>: the client delegates decisions; the bank manages the portfolio within the agreed strategy and restrictions and must keep it suitable at all times.</li></ul><p>Systems must know the mandate of each portfolio because it changes the order workflow, the checks, the fees and the reports.</p>', lvl: 'core' },
    { q: 'What is suitability, and how is it different from appropriateness?', a: '<p><b>Suitability</b> applies when the bank advises or manages: the investment must fit the client’s objectives and horizon, financial situation and ability to bear losses, and knowledge and experience. <b>Appropriateness</b> is the lighter test for non-advised business: does the client understand this type of product. The EU’s MiFID II, Switzerland’s Financial Services Act (FinSA / FIDLEG, in force since 2020) and the US Regulation Best Interest (broker-dealer recommendations to retail customers, since 2020) all follow this idea with different details. The durable principle: know the client, know the product, document why they match.</p>', fu: 'How would you implement a suitability check as a service?', lvl: 'core' },
    { q: 'Walk me through the investment process from house view to a client’s portfolio.', a: '<p>The CIO sets capital-market assumptions and a tactical view. From these come a <b>strategic asset allocation</b> per risk level (for example income, balanced, growth) and reference currency, then <b>model portfolios</b> with concrete instruments from an approved product list. Each discretionary portfolio is linked to a model; a rebalancing engine compares holdings with targets, respects restrictions and tolerance bands, and generates orders that are blocked, executed and allocated. For advisory clients the same models drive health checks and proposals that the client accepts or rejects.</p>', lvl: 'core' },
    { q: 'What is a Lombard loan? Walk through the numbers.', a: '<p>A loan secured by pledged liquid assets. Each asset gets a <b>lending value</b> = market value × (1 − haircut). Example: 400,000 bonds at 20% haircut, 500,000 equity funds at 40%, 100,000 single stock at 60% give 320,000 + 300,000 + 40,000 = 660,000. The client may borrow up to that. If equities fall 25% the lending value drops to 575,000; with a 600,000 loan there is a 25,000 shortfall and a <b>margin call</b>: add collateral, repay, or sell. If the client does not cure it in time, or a harder limit is breached, the bank may liquidate collateral. The bank earns interest and takes little credit risk if monitoring works.</p>', fu: 'What makes monitoring hard? (Intraday prices, concentration, illiquid assets, currency mismatch, reaching the client.)', lvl: 'core' },
    { q: 'How would you model clients, portfolios and accounts?', a: '<p><b>Party</b> (natural person or legal entity) with KYC data. <b>Relationship</b> or household grouping parties. <b>Roles</b> linking party to relationship or account: holder, beneficial owner, signatory, power of attorney, with validity dates. <b>Portfolio</b> with mandate, strategy, reference currency, restrictions and risk profile. <b>Accounts</b> under the portfolio: cash accounts per currency and a custody (safekeeping) account. <b>Positions</b> and <b>transactions</b> under accounts. Risk profile and tax residency belong to the party or relationship, not the account; mandate belongs to the portfolio.</p>', lvl: 'deep' },
    { q: 'What fees does a wealth client pay, and why are retrocessions restricted?', a: '<p>Typical: a mandate or advisory fee in basis points of assets (often tiered, sometimes all-in), custody fees, transaction commissions and FX margins if not all-in, product costs inside funds and structured products, and loan interest. <b>Retrocessions</b> are payments from product providers to the distributing bank. They create a conflict of interest, so the EU’s MiFID II bans retaining them for independent advice and portfolio management, the UK has banned adviser commission on retail investment advice since 2013, and Swiss court rulings and FinSA require disclosure and the client’s informed waiver, otherwise they belong to the client.</p>', lvl: 'core' },
    { q: 'What is a booking centre and why do cross-border rules matter?', a: '<p>The booking centre is the legal entity and jurisdiction where the client’s account and assets are held. It determines the applicable law, regulator, client-protection regime, data-location rules and usually the IT platform. Clients are often domiciled elsewhere, so two rule sets apply: the booking centre’s and the client’s country’s rules on which services and products may be offered there, and how. Add tax transparency: automatic exchange of account information under the OECD Common Reporting Standard and FATCA for US persons. Systems encode this as country-specific rules on advice, products, documents and reporting.</p>', lvl: 'deep' },
    { q: 'How does rebalancing work and what can go wrong?', a: '<p>Compare each portfolio’s weights with its model, compute drift, and generate trades to bring positions back, subject to tolerance bands, minimum trade sizes, restrictions (“no tobacco”, “keep this stock”), cash needs, lot sizes and taxes. Pitfalls: stale prices or positions (unsettled trades, pending corporate actions), trading too often, ignoring pending cash flows, running the same bulk job twice, and unfair allocation of partial fills. Controls: simulation, four-eyes release, idempotent run ids, pre-trade compliance checks, post-trade reconciliation against the model.</p>', lvl: 'deep' },
    { q: 'What does client reporting contain and where does the data come from?', a: '<p>Positions and valuations (custody system and price feeds), transactions (order and settlement systems), performance (time-weighted, net of fees, against a benchmark), asset allocation against the strategy, costs and charges (fee engine plus product cost data), and tax reports per jurisdiction. The hard parts are consistent valuation dates, corporate actions, accrued interest, FX conversion into the reference currency, and corrections: a late price or cancelled trade changes history, so reports need versioning and a “restated” flag.</p>', lvl: 'core' },
    { q: 'Which controls would you expect around an advisor’s order entry?', a: '<p>Authority (is this advisor allowed to act for this client and may the instructing person give orders), mandate check (client instruction evidence for advisory and execution-only), suitability or appropriateness, product eligibility for the client’s domicile and segment, concentration and restriction checks, sufficient cash or credit line, cost disclosure before the trade, call recording or e-signature, and four-eyes approval for exceptions. Each check result is stored with the order as evidence for the first and second line of defence.</p>', lvl: 'core' },
    { q: 'How would you design the collateral monitoring service for Lombard lending?', a: '<p>Inputs: pledged positions, prices, haircut rules per security with concentration and currency add-ons, drawn loans and limits. On each price or position event recompute lending value per facility, incrementally. States: OK → EARLY_WARNING → MARGIN_CALL → CLOSE_OUT, each with timestamps, notifications and deadlines; transitions are events in an audit log. Requirements: correctness under stale or missing prices (fall back conservatively and flag), idempotent recomputation, burst capacity on volatile days, and a daily reconciliation of positions against the custody system so the bank never lends against assets that have left.</p>', lvl: 'deep' },
    { q: 'Where is generative AI used in wealth management, and with what controls?', a: '<p>Mostly as an <b>assistant to the advisor</b>, not as the advisor: meeting notes and follow-up drafts, search over research and policy, first drafts of proposals and client reports, extracting data from onboarding documents. Several large banks have said publicly that such tools are in use; the productivity figures they quote are their own.</p><p>Controls: the advisor reads and owns what goes to the client; numbers come from the portfolio system, not from the model; the <b>suitability check stays a deterministic rule</b> on the final proposal; client data stays inside approved systems and booking-centre rules; drafts, sources and edits are kept as records. See <a href="sanc-ai-model-governance.html">AI and model governance</a> and <a href="bank-tech-landscape.html">bank technology now</a>.</p>', fu: 'What would you test before release? Wrong figures, missing risk warnings, mixing up two clients, and leaking restricted research.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Date-sensitive points were checked by web search in December 2026. I read search extracts, not the full documents, so open the source before relying on a detail. <ul><li><a href="https://www.matheson.com/insights/retail-investment-strategy-omnibus-directive-rejected-by-european-parliament/" target="_blank" rel="noopener">Matheson</a> and <a href="https://www.arthurcox.com/insights/eu-retail-investment-strategy-parliament-rejects-directive-but-approves-priips-reforms/" target="_blank" rel="noopener">Arthur Cox</a> on the EU Retail Investment Strategy: on 12 November 2026 the European Parliament rejected the directive that would have changed the MiFID II rules on inducements and value for money, and approved the reform of the product key information document (PRIIPs). So the MiFID II rules described here still stand</li></ul> The rest is standard industry knowledge and was not traced to a source here: the MiFID II ban for independent advice and portfolio management, the UK commission ban of 2013, and the Swiss position under court rulings and FinSA. Client cases, prices, haircuts and limits are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Mandates and suitability (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

enum RiskLevel { CONSERVATIVE, BALANCED, GROWTH, AGGRESSIVE }     // ordered: ordinal() compares

record ClientProfile(RiskLevel riskLevel, java.util.Set<String> knownProductTypes, String domicile) {}
record Product(String isin, String type, RiskLevel productRisk, boolean complex,
               java.util.Set<String> allowedDomiciles) {}

sealed interface Mandate {
    record ExecutionOnly() implements Mandate {}
    record Advisory() implements Mandate {}
    record Discretionary(String strategyCode) implements Mandate {}
}

sealed interface CheckResult {
    record Pass() implements CheckResult {}
    record Warn(String message) implements CheckResult {}       // client may proceed, warning is recorded
    record Block(String reason) implements CheckResult {}
}

final class PreTradeCheck {
    static CheckResult check(Mandate mandate, ClientProfile c, Product p, boolean clientInstructionOnFile,
                             BigDecimal positionWeightAfterTrade) {
        if (!p.allowedDomiciles().contains(c.domicile()))
            return new CheckResult.Block("product not offered to clients domiciled in " + c.domicile());
        boolean knows = c.knownProductTypes().contains(p.type());
        boolean tooRisky = p.productRisk().ordinal() > c.riskLevel().ordinal();
        boolean concentrated = positionWeightAfterTrade.compareTo(new BigDecimal("0.20")) > 0;

        return switch (mandate) {
            case Mandate.ExecutionOnly m -> !clientInstructionOnFile ? new CheckResult.Block("no client order")
                : (p.complex() && !knows) ? new CheckResult.Warn("appropriateness: client lacks knowledge of " + p.type())
                : new CheckResult.Pass();
            case Mandate.Advisory m -> !clientInstructionOnFile ? new CheckResult.Block("client has not accepted the proposal")
                : (tooRisky || !knows || concentrated) ? new CheckResult.Block("recommendation not suitable")
                : new CheckResult.Pass();
            case Mandate.Discretionary m -> (tooRisky || concentrated)
                ? new CheckResult.Block("outside strategy " + m.strategyCode())
                : new CheckResult.Pass();          // no client instruction needed: the bank decides
        };
    }
}`, note: 'The 20% concentration limit and the risk scale are placeholders. The point is the shape: the mandate decides which checks apply and whether a client instruction is required, and the result is stored with the order.' },
    { title: 'Lombard monitoring (Postgres)', lang: 'sql', code: `CREATE TABLE credit_facility (
  facility_id   bigint PRIMARY KEY,
  client_id     bigint        NOT NULL,
  currency      char(3)       NOT NULL,
  credit_limit  numeric(18,2) NOT NULL,
  drawn_amount  numeric(18,2) NOT NULL DEFAULT 0 CHECK (drawn_amount >= 0)
);
CREATE TABLE pledged_position (
  facility_id   bigint        NOT NULL REFERENCES credit_facility,
  isin          char(12)      NOT NULL,
  quantity      numeric(20,4) NOT NULL,
  PRIMARY KEY (facility_id, isin)
);
CREATE TABLE haircut_rule (
  isin          char(12) PRIMARY KEY,
  haircut       numeric(5,4)  NOT NULL CHECK (haircut BETWEEN 0 AND 1)   -- 1 = no lending value
);
CREATE TABLE price (isin char(12), price_date date, price numeric(20,8), PRIMARY KEY (isin, price_date));

WITH lv AS (
  SELECT pp.facility_id,
         sum(pp.quantity * coalesce(pr.price, 0))            AS market_value,
         sum(pp.quantity * coalesce(pr.price, 0) * (1 - coalesce(h.haircut, 1))) AS lending_value,   -- unknown asset: 0
         count(*) FILTER (WHERE pr.price IS NULL)            AS unpriced
  FROM   pledged_position pp
  LEFT   JOIN price pr ON pr.isin = pp.isin AND pr.price_date = current_date
  LEFT   JOIN haircut_rule h ON h.isin = pp.isin
  GROUP  BY pp.facility_id
), v AS (                                                -- every facility, even with nothing pledged
  SELECT f.facility_id, f.drawn_amount, coalesce(lv.market_value, 0) AS market_value,
         coalesce(lv.lending_value, 0) AS lending_value, coalesce(lv.unpriced, 0) AS unpriced
  FROM   credit_facility f LEFT JOIN lv USING (facility_id)
)
SELECT v.facility_id, v.drawn_amount, v.market_value, round(v.lending_value, 2) AS lending_value,
       round(v.drawn_amount - v.lending_value, 2) AS shortfall, v.unpriced,
       CASE WHEN v.drawn_amount <= 0.90 * v.lending_value THEN 'OK'
            WHEN v.drawn_amount <= v.lending_value        THEN 'EARLY_WARNING'
            WHEN v.drawn_amount <= 1.10 * v.lending_value THEN 'MARGIN_CALL'
            ELSE 'CLOSE_OUT' END AS status
FROM   v
WHERE  v.drawn_amount > 0
ORDER  BY v.drawn_amount / nullif(v.lending_value, 0) DESC NULLS FIRST;   -- no lending value at all: top of the list`, note: 'A position with no price for today counts as zero, which <b>lowers</b> lending value: the conservative failure mode. The <code>unpriced</code> column tells you that the alarm may be a data problem. With inner joins a facility without any price would vanish from the report, which is the dangerous failure. Thresholds (90%, 110%) are illustrative.' },
    { title: 'Drift against the model (SQL)', lang: 'sql', code: `-- portfolio_position(portfolio_id, asset_class, market_value)
-- model_weight(strategy_code, asset_class, target_weight)   weights sum to 1 per strategy
WITH w AS (
  SELECT p.portfolio_id, p.strategy_code, pos.asset_class,
         pos.market_value,
         pos.market_value / sum(pos.market_value) OVER (PARTITION BY p.portfolio_id) AS weight,
         sum(pos.market_value) OVER (PARTITION BY p.portfolio_id)                    AS total
  FROM   portfolio p JOIN portfolio_position pos USING (portfolio_id)
  WHERE  p.mandate_type = 'DISCRETIONARY'
)
SELECT w.portfolio_id, m.asset_class,
       round(100 * coalesce(w.weight, 0), 2)                        AS weight_pct,
       round(100 * m.target_weight, 2)                              AS target_pct,
       round(100 * (coalesce(w.weight, 0) - m.target_weight), 2)    AS drift_pp,
       round(m.target_weight * w.total - coalesce(w.market_value, 0), 2) AS trade_amount  -- + buy, - sell
FROM   w JOIN model_weight m
       ON m.strategy_code = w.strategy_code AND m.asset_class = w.asset_class
WHERE  abs(coalesce(w.weight, 0) - m.target_weight) > 0.05           -- tolerance band: 5 points
ORDER  BY w.portfolio_id, abs(coalesce(w.weight, 0) - m.target_weight) DESC;`, note: 'Simplified: an asset class the portfolio does not hold at all needs an outer join from the model side. A real engine also applies minimum trade sizes, restrictions and pending cash flows.' }
  ]
});
