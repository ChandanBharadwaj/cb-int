IA.register({
  track: 'domain',
  slug: 'bank-risk-capital',
  title: 'Risk, capital & regulation',
  tagline: 'A bank takes risks on purpose and funds itself mostly with other people’s money. Regulation asks one question in many forms: <b>is there enough capital to absorb the losses, and enough liquid assets to survive the outflows?</b> Risk systems exist to answer it with numbers every day, and to prove where the numbers came from.',
  tldr: {
    problem: 'Risk and regulatory projects look like alphabet soup: PD, LGD, RWA, CET1, VaR, LCR, FRTB, BCBS 239. Without the underlying picture you cannot say why your data pipeline matters, or why a reconciliation difference becomes a finding from the regulator.',
    model: 'Measure each risk as a potential loss. <b>Expected loss</b> is priced in and covered by provisions. <b>Unexpected loss</b> is covered by <b>capital</b>. Assets are scaled by riskiness into <b>risk-weighted assets</b> (RWA) and <code>capital ratio = capital / RWA</code> must stay above a minimum plus buffers. Separate rules cover leverage and liquidity.',
    hook: 'Three ratios to remember: <b>CET1 / RWA</b> (can it absorb losses?), <b>Tier 1 / total exposure</b> (is it too leveraged, whatever the risk weights say?), <b>liquid assets / 30-day stressed outflows</b> (can it pay next month?).',
    facts: [
      { v: '4.5% · 6% · 8%', l: 'Basel III minimum ratios to RWA for CET1, Tier 1 and total capital; a 2.5% capital conservation buffer sits on top, in CET1' },
      { v: '3%', l: 'Basel III minimum leverage ratio: Tier 1 capital divided by total exposure, with no risk weighting' },
      { v: '≥ 100%', l: 'required level for both liquidity ratios: LCR (30-day stress) and NSFR (one-year stable funding)' }
    ]
  },
  intro: {
    what: 'Risk management measures how much the bank could lose and keeps that within what its capital and liquidity can bear. Regulation sets the minimum: international standards from the Basel Committee (Basel III), turned into law and supervised by national and regional authorities. The balance-sheet basics are in <a href="bank-how-banks-work.html">How a bank works</a>.',
    analogy: { icon: '🛟', title: 'A ship and its safety margins', text: 'Cargo is the bank’s assets: the more dangerous the cargo, the more it counts against the limit (risk weights). Freeboard, the height of the deck above the water, is capital: it absorbs the waves. Fresh water on board is liquidity: a sound ship is still lost if the crew cannot survive until port. The inspector (the supervisor) checks all three and runs storm drills (stress tests).' },
    steps: [
      { t: 'Name the risks', d: '<b>Credit</b>: a borrower does not repay. <b>Market</b>: prices move against trading positions. <b>Liquidity</b>: the bank cannot pay what is due. <b>Operational</b>: failed processes, systems, people, fraud, cyber. <b>Counterparty</b>: the other side of a <a href="bank-fx-rates-derivatives.html">derivative</a> defaults while it owes you.' },
      { t: 'Measure expected loss', d: 'For credit: <code>EL = PD × LGD × EAD</code>. Probability of default, loss given default (the share not recovered) and exposure at default. A 1,000,000 loan with PD 2% and LGD 45% has an expected loss of 9,000 a year.' },
      { t: 'Hold capital for the unexpected', d: 'Losses in a bad year are far above the average. Capital covers that gap. Regulators turn each exposure into <b>risk-weighted assets</b>: amount × risk weight. A government bond may weigh 0%, a corporate loan 100%.' },
      { t: 'Check the capital ratio', d: '<code>CET1 ratio = CET1 capital / RWA</code>. CET1 (common equity tier 1) is the best capital: shares and retained earnings. It must exceed 4.5% plus buffers. Falling into the buffers restricts dividends and bonuses.' },
      { t: 'Check leverage and liquidity', d: 'The leverage ratio ignores risk weights as a backstop. The <b>LCR</b> requires enough high-quality liquid assets for 30 days of stressed outflows; the <b>NSFR</b> requires stable funding for long-term assets.' },
      { t: 'Stress, report, prove', d: 'Stress tests replay severe scenarios. Results go to the board and supervisors. Every number must be traceable to source data: that is what BCBS 239 demands and why data lineage and reconciliation are regulatory topics.' }
    ],
    widget: 'bank-risk-capital-intro',
    terms: [
      ['PD / LGD / EAD', 'Probability of default (over one year), loss given default (% of exposure lost), exposure at default (amount outstanding when default happens).'],
      ['RWA', 'Risk-weighted assets: exposures multiplied by risk weights, plus equivalents for market and operational risk. The denominator of capital ratios.'],
      ['CET1 / AT1 / Tier 2', 'Capital layers by quality: common equity; perpetual instruments that can be written down or converted; subordinated debt. Tier 1 = CET1 + AT1.'],
      ['VaR', 'Value at risk: the loss that should not be exceeded over a horizon with a given confidence, e.g. 99% over one day.'],
      ['expected shortfall (ES)', 'The average loss in the cases beyond the VaR threshold. It looks into the tail that VaR ignores.'],
      ['HQLA', 'High-quality liquid assets: cash at the central bank and securities that can be sold or pledged quickly even in stress.'],
      ['G-SIB', 'Global systemically important bank: gets an extra capital surcharge and stricter requirements.'],
      ['bail-in', 'Writing down or converting shareholders’ and creditors’ claims to recapitalise a failing bank, instead of using taxpayers’ money.']
    ]
  },
  visual: {
    title: 'From asset mix to capital ratio',
    caption: 'Set the amount in each asset class. Each has a risk weight, and their sum is RWA. The CET1 ratio is capital divided by RWA; the bar shows it against the requirement stack (4.5% minimum, 2.5% conservation buffer, optional 1% G-SIB surcharge). The leverage ratio uses total assets with no weights. Then pull the loss slider: losses come straight out of capital. Risk weights are simplified and illustrative.'
  },
  gotchas: [
    { trap: 'Confusing capital with cash or reserves', why: 'Capital is not a pile of money set aside. It is the part of funding that belongs to shareholders (and loss-absorbing investors) and sits on the <b>liability side</b>. Liquidity is about the <b>asset side</b>: what can be turned into cash fast.', fix: 'Say “capital absorbs losses, liquidity pays bills”. A bank can have high capital and still run out of liquidity, and the reverse.' },
    { trap: 'Reading VaR as the worst case', why: 'A 99% one-day VaR of 10 million says: on about 1 trading day in 100 the loss is expected to be <b>larger</b> than 10 million. It says nothing about how much larger.', fix: 'Report expected shortfall and stress scenarios next to VaR, and back-test: count the days the actual loss exceeded VaR.' },
    { trap: 'Optimising risk weights instead of risk', why: 'Risk-weighted ratios can look healthy while the balance sheet is huge, if assets carry low weights (for example sovereign bonds at 0%) or internal models are optimistic.', fix: 'That is why Basel III added the unweighted leverage ratio and, in its final version, an output floor that limits how far internal-model RWA can fall below the standardised calculation (72.5% when fully phased in). Not every country follows: the final US rules of December 2026 have no output floor.' },
    { trap: 'Different numbers for the same exposure in risk and finance', why: 'Risk systems and the general ledger are fed by different pipelines, cut-off times and hierarchies. If total loans in the risk report differ from the balance sheet, supervisors stop trusting both.', fix: 'Reconcile risk data to the ledger at an agreed level, with documented and explained differences. Use shared reference data: one counterparty id, one product taxonomy, one legal-entity hierarchy.' },
    { trap: 'Manual spreadsheets in the risk reporting chain', why: 'End-user computing without version control, validation or lineage is the classic BCBS 239 finding. A crisis needs exposure to one counterparty across the whole group in hours, and spreadsheets do not aggregate in hours.', fix: 'Automate aggregation, keep lineage from report cell to source system, version the logic and inputs so a report can be reproduced exactly as of its date, and measure data quality with owned controls.' },
    { trap: 'Treating provisions and capital as the same buffer', why: '<b>Provisions</b> cover expected credit losses and are an expense that reduces profit, and therefore capital, today. <b>Capital</b> is for unexpected losses. A jump in provisions (for example loans moving to stage 2 under IFRS 9) cuts the CET1 ratio even before any default happens.', fix: 'Model both: expected-loss forecasts drive provisions and profit; unexpected-loss measures drive capital. Stress tests project both through time.' },
    { trap: 'Quoting regulatory numbers without scope or date', why: 'Basel sets minimum standards. Each jurisdiction implements them with its own timing, add-ons and exemptions, and each bank has its own Pillar 2 requirement. “The requirement is 10.5%” is true for one bank on one date.', fix: 'Name the framework and jurisdiction, separate the Basel minimum from buffers and bank-specific add-ons, and check current rules before stating a figure.' }
  ],
  scenarios: [
    { title: 'Counterparty exposure cannot be aggregated in a crisis', symptom: 'A large hedge fund is rumoured to be failing on a Friday afternoon. Management asks: “what is our total exposure, across loans, derivatives, securities financing and prime brokerage, in all legal entities?” The answer takes several days and changes twice.', cause: 'Each business line identified the client differently. Collateral and netting agreements lived in separate systems, and group-level aggregation was a monthly, partly manual process.', fix: 'A single counterparty master with legal-entity hierarchy (LEI, parent relationships) referenced by every source system; daily automated aggregation of exposure net of collateral; on-demand drill-down; and regular “fire drills” with a time limit. This capability is the core of <b>BCBS 239</b>.' },
    { title: 'CET1 ratio drops after an RWA calculation fix', symptom: 'After a data-quality project, RWA rise by 4% overnight with no change in business. The CET1 ratio falls by half a percentage point and must be explained to the supervisor.', cause: 'Collateral for many loans had been linked through a free-text reference. Where the link failed, a default mapping had treated loans as secured. The fix exposed that they could not be proven secured, so they received the higher unsecured risk weight.', fix: 'Conservative defaults: missing or unverifiable data must get the <b>higher</b> risk weight, never the lower. Add completeness checks on collateral links, report the share of exposures on default values as a quality metric, and give risk-relevant fields an owner in the source system.', fixCode: `-- Exposures whose risk weight relies on collateral that cannot be linked or is stale
SELECT e.exposure_id, e.counterparty_id, e.ead, e.risk_weight, c.collateral_id, c.valuation_date
FROM   exposure e
LEFT   JOIN collateral_link l USING (exposure_id)
LEFT   JOIN collateral c USING (collateral_id)
WHERE  e.treated_as_secured
AND   (c.collateral_id IS NULL OR c.valuation_date < current_date - interval '1 year');`, lang: 'sql' },
    { title: 'VaR limit breach caused by a bad price', symptom: 'Overnight VaR for a bond desk triples and breaches its limit. Traders say the positions did not change.', cause: 'One illiquid bond received a stale-then-corrected price, producing a huge one-day return in the historical time series. Historical-simulation VaR replayed that jump as if it were real market behaviour.', fix: 'Validate market data before use: stale-price detection, jump thresholds with review, proxy rules for illiquid instruments. Keep the time series versioned and document corrections. The limit breach process still runs: it is recorded, explained and signed off rather than silently recalculated.' },
    { title: 'LCR falls below the internal limit at month end', symptom: 'On the last day of the quarter the liquidity coverage ratio is reported at 104% against an internal limit of 110%. Treasury is surprised; their intraday view showed 125%.', cause: 'Large corporate deposits were classified as “operational” (low outflow rate) in the treasury tool but as “non-operational” (higher outflow rate) in the regulatory engine, because the two used different product-mapping tables. A securities-lending maturity was also missed in the forecast.', fix: 'One classification service used by both, with versioned rules. Daily LCR produced by the regulatory engine, not only at month end. Reconcile the two views every day and explain differences.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three loans with their PD, LGD and exposure. What are the portfolio’s expected loss and its expected-loss rate?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public class Main {
    record Loan(String ead, String pd, String lgd) {
        BigDecimal exposure() { return new BigDecimal(ead); }
        BigDecimal expectedLoss() {
            return exposure().multiply(new BigDecimal(pd)).multiply(new BigDecimal(lgd));
        }
    }
    public static void main(String[] a) {
        List<Loan> book = List.of(
            new Loan("1000000", "0.02", "0.45"),     // unsecured corporate loan
            new Loan("500000", "0.10", "0.60"),      // weak borrower
            new Loan("2000000", "0.005", "0.25"));   // well-secured mortgage
        BigDecimal el = book.stream().map(Loan::expectedLoss).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal ead = book.stream().map(Loan::exposure).reduce(BigDecimal.ZERO, BigDecimal::add);
        System.out.println(el.setScale(2, RoundingMode.HALF_UP) + " "
            + el.multiply(new BigDecimal("100")).divide(ead, 2, RoundingMode.HALF_UP) + "%");
    }
}`, options: ['41500.00 1.19%', '70000.00 2.00%', '41500.00 4.17%', '39000.00 1.11%'], answer: 0, run: true, expect: '41500.00 1.19%', explain: '9,000 + 30,000 + 2,500 = <b>41,500</b>. The smallest loan contributes most because both its PD and LGD are high. On 3,500,000 of exposure that is <b>1.19%</b>. This is the cost that pricing and provisions must cover; capital is for the years that turn out much worse.' },
    { kind: 'predict', q: 'A bank’s assets and risk weights are below, with CET1 capital of 60. It must hold 4.5% minimum + 2.5% conservation buffer + 1.0% G-SIB surcharge. It then loses 20 on corporate loans. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

public class Main {
    static BigDecimal rwa(Map<String, BigDecimal[]> assets) {
        return assets.values().stream().map(v -> v[0].multiply(v[1])).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    static BigDecimal pct(BigDecimal capital, BigDecimal rwa) {
        return capital.multiply(new BigDecimal("100")).divide(rwa, 2, RoundingMode.HALF_UP);
    }
    static BigDecimal[] of(String amount, String weight) {
        return new BigDecimal[] { new BigDecimal(amount), new BigDecimal(weight) };
    }
    public static void main(String[] a) {
        Map<String, BigDecimal[]> assets = new LinkedHashMap<>();
        assets.put("sovereign", of("200", "0"));
        assets.put("mortgages", of("400", "0.35"));
        assets.put("corporate", of("300", "1.00"));
        assets.put("high risk", of("100", "1.50"));
        BigDecimal cet1 = new BigDecimal("60"), loss = new BigDecimal("20");
        BigDecimal before = pct(cet1, rwa(assets));
        String rwaBefore = rwa(assets).setScale(0, RoundingMode.HALF_UP).toPlainString();

        assets.put("corporate", of("280", "1.00"));            // written-off loans leave the book
        BigDecimal after = pct(cet1.subtract(loss), rwa(assets));
        BigDecimal minimum = new BigDecimal("4.5"), withBuffers = new BigDecimal("8.0");
        String status = after.compareTo(withBuffers) >= 0 ? "OK"
            : after.compareTo(minimum) >= 0 ? "BUFFER_BREACH" : "MINIMUM_BREACH";
        System.out.println(rwaBefore + " " + before + "% " + after + "% " + status);
    }
}`, options: ['1000 6.00% 4.00% MINIMUM_BREACH', '590 10.17% 7.02% BUFFER_BREACH', '590 10.17% 6.78% BUFFER_BREACH', '590 10.17% 7.02% OK'], answer: 1, run: true, expect: '590 10.17% 7.02% BUFFER_BREACH', explain: 'RWA = 0 + 140 + 300 + 150 = <b>590</b>, so 60 of CET1 is <b>10.17%</b>. After the loss, CET1 is 40 and RWA 570: <b>7.02%</b>. That is above the 4.5% minimum but inside the buffers (8.0% needed), so the bank faces limits on dividends, buy-backs and bonuses until it rebuilds capital. Note the leverage: a loss of 2% of total assets cost a third of the capital.' },
    { kind: 'predict', q: 'The liquidity coverage ratio is HQLA ÷ net cash outflows over 30 days, where inflows may offset at most 75% of outflows. Two banks have the same HQLA (120) and outflows (150); one expects inflows of 60, the other 140. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static String lcr(String hqla, String outflows, String inflows) {
        BigDecimal out = new BigDecimal(outflows);
        BigDecimal cappedIn = new BigDecimal(inflows).min(out.multiply(new BigDecimal("0.75")));
        BigDecimal net = out.subtract(cappedIn);
        return new BigDecimal(hqla).multiply(new BigDecimal("100")).divide(net, 2, RoundingMode.HALF_UP) + "%";
    }
    public static void main(String[] a) {
        System.out.println(lcr("120", "150", "60") + " " + lcr("120", "150", "140"));
    }
}`, options: ['133.33% 1200.00%', '80.00% 80.00%', '133.33% 320.00%', '200.00% 85.71%'], answer: 2, run: true, expect: '133.33% 320.00%', explain: 'Bank 1: net outflow 150 − 60 = 90, LCR = 120 / 90 = <b>133.33%</b>. Bank 2: inflows are capped at 75% × 150 = 112.5, so net outflow is 37.5, not 10: LCR = <b>320%</b>, not 1,200%. The cap forces every bank to hold liquid assets for at least a quarter of its stressed outflows instead of relying on promised inflows.' },
    { kind: 'concept', q: 'A desk reports a one-day 99% VaR of 10 million. Which statement is correct?', options: ['The desk cannot lose more than 10 million in a day', 'On about 1 day in 100 the loss is expected to exceed 10 million; VaR does not say by how much', 'The desk will lose 10 million on 99% of days', 'The average daily loss is 10 million'], answer: 1, explain: 'VaR is a quantile, not a maximum. Expected shortfall averages the losses beyond it. The Basel market-risk framework (FRTB) replaced 99% VaR with 97.5% expected shortfall for internal models for this reason.' },
    { kind: 'concept', q: 'A loan is performing but the borrower’s credit quality has deteriorated significantly since the loan was granted. Under IFRS 9, what changes?', options: ['Nothing until default', 'It moves from stage 1 to stage 2: the provision goes from 12-month to lifetime expected credit loss', 'It is written off', 'It moves to the trading book'], answer: 1, explain: 'Stage 1: 12-month ECL. Stage 2 (significant increase in credit risk; more than 30 days past due is a rebuttable indicator): lifetime ECL. Stage 3: credit-impaired. What happens to the loan itself is in <a href="bank-lending-credit.html">Lending &amp; the credit lifecycle</a>. Provisions can jump sharply at the stage 1 to 2 move, well before any default.' },
    { kind: 'concept', q: 'Which order of loss absorption is right when a bank fails and is resolved by bail-in?', options: ['Insured depositors, then shareholders', 'Shareholders (CET1), then AT1, then Tier 2, then other bail-in-able debt; insured deposits are protected', 'Taxpayers first', 'Senior bondholders, then shareholders'], answer: 1, explain: 'Losses run up the creditor hierarchy from the most junior claim. The aim is that owners and investors, not taxpayers, pay, and that critical functions (payments, deposits) continue. Real cases can differ: in March 2023 Credit Suisse’s AT1 bonds were written off while shareholders still received UBS shares. A Swiss court ruled in October 2025 that the write-off order was unlawful; appeals are pending.' },
    { kind: 'concept', q: 'Why does BCBS 239 create so much data-engineering work?', options: ['It mandates a specific database', 'It requires risk data that is accurate, complete, timely and adaptable, aggregated across the group, with governance and traceability, also in a crisis', 'It bans spreadsheets by law', 'It sets capital ratios'], answer: 1, explain: 'The Basel Committee’s 2013 principles for risk data aggregation and risk reporting are about capability: reconciled, well-defined data, automated aggregation, lineage, and fast ad-hoc reports. That turns into data ownership, golden sources, lineage tooling and reconciliations.' },
    { kind: 'concept', q: 'Two banks both report a CET1 ratio of 14%. Bank X has a leverage ratio of 6%, bank Y of 3.2%. What does that tell you?', options: ['Y is safer', 'Y has much lower average risk weights: a bigger balance sheet per unit of capital, and more reliance on those weights being right', 'They are identical', 'X has more liquidity'], answer: 1, explain: 'Average risk weight = leverage ratio ÷ capital ratio (roughly, ignoring AT1 and off-balance-sheet items): about 43% for X and 23% for Y. If Y’s low-weighted assets turn out riskier than assumed, it has little unweighted capital behind them.' }
  ],
  interview: [
    { q: 'What are the main risk types in a bank?', a: '<ul><li><b>Credit risk</b>: borrowers or issuers fail to pay. The largest for most banks.</li><li><b>Market risk</b>: losses from moves in rates, FX, equities, credit spreads, commodities on trading positions; plus interest-rate risk in the banking book.</li><li><b>Liquidity risk</b>: unable to meet payments or fund assets at a reasonable cost.</li><li><b>Operational risk</b>: failed processes, people, systems or external events, including cyber, fraud, legal and conduct.</li><li><b>Counterparty credit risk</b>: a derivative or securities-financing counterparty defaults while the contract has positive value for the bank.</li></ul>', lvl: 'core' },
    { q: 'Explain PD, LGD, EAD and expected loss with numbers.', a: '<p><b>PD</b> is the probability the borrower defaults within a year. <b>LGD</b> is the share of the exposure lost after recoveries and collateral. <b>EAD</b> is the amount outstanding at default, including likely drawings on undrawn credit lines. <code>EL = PD × LGD × EAD</code>. A 1,000,000 loan with PD 2% and LGD 45%: 9,000. Expected loss is a cost of doing business covered by the margin and by provisions. Capital covers <b>unexpected loss</b>: the difference between a severe-year loss (a high quantile of the loss distribution) and the expected loss.</p>', fu: 'Which of the three does collateral change? (Mainly LGD.)', lvl: 'core' },
    { q: 'What is capital, and what are CET1, AT1 and Tier 2?', a: '<p>Capital is funding that can absorb losses without the bank defaulting. <b>CET1</b>: ordinary shares and retained earnings minus deductions such as goodwill; absorbs losses first and fully. <b>AT1</b>: perpetual instruments with no obligation to pay coupons that are written down or converted to shares at a trigger. <b>Tier 2</b>: subordinated debt that absorbs losses when the bank fails. Tier 1 = CET1 + AT1 (“going-concern” capital); total capital adds Tier 2 (“gone-concern”).</p>', lvl: 'core' },
    { q: 'How is the CET1 ratio calculated and what are the Basel III requirements?', a: '<p><code>CET1 ratio = CET1 capital / RWA</code>. RWA are credit exposures times risk weights, plus market-risk and operational-risk capital requirements multiplied by 12.5. Basel III minimums: CET1 4.5%, Tier 1 6%, total capital 8%. On top, in CET1: capital conservation buffer 2.5%, a countercyclical buffer set by national authorities (0 to 2.5%), and a surcharge for global systemically important banks (buckets from 1% upward). Supervisors add bank-specific Pillar 2 requirements. Breaching the buffers is allowed but restricts distributions; breaching the minimum threatens the licence.</p>', fu: 'What is Pillar 1, 2 and 3? (Minimum requirements; supervisory review and bank-specific add-ons; public disclosure.)', lvl: 'core' },
    { q: 'Why is there a leverage ratio as well as risk-weighted ratios?', a: '<p>Risk weights can be wrong or gamed: before 2008 some banks had strong risk-weighted ratios and very thin equity against total assets. The leverage ratio = Tier 1 capital / total exposure (on-balance-sheet assets plus derivatives and off-balance-sheet items, unweighted), minimum 3%, with a higher requirement for global systemically important banks. National add-ons change: from 1 April 2026 the US caps the add-on for the bank subsidiaries of these groups at 1 point, so at most 4% instead of 6%. It is a simple backstop that binds when average risk weights are low.</p>', lvl: 'core' },
    { q: 'Explain LCR and NSFR.', a: '<p><b>Liquidity coverage ratio</b> = stock of high-quality liquid assets / total net cash outflows over a 30-day stress scenario, at least 100%. Outflows apply run-off rates by funding type (stable insured retail deposits low, wholesale funding high); inflows are capped at 75% of outflows. <b>Net stable funding ratio</b> = available stable funding / required stable funding, at least 100%, over a one-year horizon: long-term, illiquid assets must be backed by stable funding such as equity, long-term debt and sticky deposits. LCR is about surviving a month; NSFR is about the structure of the balance sheet.</p>', lvl: 'core' },
    { q: 'What is VaR, how is it calculated and what are its limits?', a: '<p>The loss not exceeded with a given confidence over a horizon. Methods: <b>historical simulation</b> (apply past daily moves to today’s positions and take the quantile), <b>parametric</b> (assume a distribution and use volatilities and correlations), <b>Monte Carlo</b> (simulate scenarios). Limits: says nothing about the tail beyond the quantile, depends on the history window, underestimates illiquid positions, is not additive. Hence back-testing, stressed VaR, and under the Fundamental Review of the Trading Book (FRTB) expected shortfall at 97.5% with liquidity horizons per risk factor. </p><p>FRTB dates at the end of 2026: <b>Switzerland</b> in force since 1 January 2025; <b>EU</b> from 1 January 2027, with multipliers that soften the effect for three years; <b>UK</b> from 1 January 2027, internal models from 1 January 2028; <b>US</b> final rules of December 2026, effective 1 January 2028.</p>', lvl: 'deep' },
    { q: 'What is BCBS 239 and what did it mean for your work as an engineer?', a: '<p>The Basel Committee’s “Principles for effective risk data aggregation and risk reporting” (January 2013): 14 principles covering governance and IT architecture, aggregation capabilities (accuracy and integrity, completeness, timeliness, adaptability), reporting practices, and supervisory review. In practice: defined data owners and a business glossary, golden sources for counterparty, instrument and hierarchy data, documented lineage from report to source, automated controls and reconciliations (especially risk vs finance), data-quality metrics, and the ability to produce ad-hoc aggregations quickly in stress. Today lineage is usually captured from the pipelines themselves (metadata events per job run) instead of drawn by hand, and AI tools help to draft descriptions and find gaps; an owner still approves them. See <a href="bank-tech-landscape.html">bank technology now</a>.</p>', fu: 'How would you implement lineage for a figure in a risk report?', lvl: 'deep' },
    { q: 'What is a stress test?', a: '<p>A projection of the bank’s losses, income, RWA and capital under a severe but plausible scenario (deep recession, rate shock, market crash) over several years. Supervisors run them regularly, for example the Federal Reserve’s annual test, which feeds a bank’s stress capital buffer, and the EU-wide exercise coordinated by the EBA. Banks run their own for planning (ICAAP for capital, ILAAP for liquidity in the EU terminology). For IT it means reproducible end-to-end runs over the full balance sheet with scenario parameters, versioned models and inputs, and explainable results.</p>', lvl: 'core' },
    { q: 'How do provisions under IFRS 9 work?', a: '<p>Expected credit loss (ECL) is recognised from day one. <b>Stage 1</b> (no significant deterioration): 12-month ECL. <b>Stage 2</b> (significant increase in credit risk since origination): lifetime ECL. <b>Stage 3</b> (credit-impaired, typically 90 days past due or unlikely to pay): lifetime ECL, interest recognised on the net amount. ECL is forward-looking and probability-weighted over macroeconomic scenarios. US GAAP uses CECL instead: lifetime expected loss from day one for all loans. Engineering: origination-date credit quality must be stored, staging rules must be auditable, and each run must be reproducible.</p>', lvl: 'deep' },
    { q: 'What do “too big to fail”, resolution and bail-in mean?', a: '<p>A bank is too big to fail if its disorderly collapse would damage the financial system so much that the state feels forced to rescue it. Post-2008 reforms aim to make failure possible without taxpayers: higher capital and surcharges for systemic banks, <b>recovery and resolution plans</b> (“living wills”), <b>loss-absorbing capacity</b> beyond capital (TLAC for global systemically important banks, MREL in the EU), and resolution authorities with the power to <b>bail in</b>: write down or convert shares, AT1, Tier 2 and eligible senior debt in order, so the critical functions can continue in a recapitalised bank.</p>', lvl: 'deep' },
    { q: 'Who regulates banks?', a: '<p>The <b>Basel Committee</b> sets international minimum standards but has no legal power. Law and supervision are local. Switzerland: <b>FINMA</b> supervises, the Swiss National Bank looks after financial stability. Euro area: the <b>ECB</b> directly supervises significant banks within the Single Supervisory Mechanism together with national authorities; the EBA drafts common technical standards. UK: the <b>PRA</b> (prudential, part of the Bank of England) and the <b>FCA</b> (conduct). US: the <b>Federal Reserve</b>, <b>OCC</b> and FDIC for banks, the <b>SEC</b> and CFTC for securities and derivatives. International groups answer to several at once, which is why regulatory reporting systems are parameterised by legal entity and jurisdiction.</p>', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: 'Date-sensitive points were checked by web search in December 2026. I read search extracts, not the full documents, so open the source before relying on a detail. <ul><li><a href="https://www.finma.ch/en/news/2024/03/20240327-mm-basel-iii-umsetzung" target="_blank" rel="noopener">FINMA</a>: final Basel III in Switzerland from 1 January 2025</li><li><a href="https://eur-lex.europa.eu/eli/reg_del/2026/1221/oj" target="_blank" rel="noopener">Delegated Regulation (EU) 2026/1221</a>: temporary relief for market risk in the EU, 2027 to 2029</li><li><a href="https://www.bankofengland.co.uk/prudential-regulation/publication/2026/january/implementation-of-basel-3-1-final-rules-policy-statement" target="_blank" rel="noopener">Bank of England</a> on Basel 3.1 (January 2026)</li><li><a href="https://www.mayerbrown.com/en/insights/publications/2026/12/us-banking-regulators-finalize-reforms-to-capital-requirements" target="_blank" rel="noopener">Mayer Brown</a> and <a href="https://www.stblaw.com/the-basel-iii-endgame-arrives-banking-agencies-finalize-basel-iii-capital-overhaul/" target="_blank" rel="noopener">Simpson Thacher</a> on the final US capital rules (December 2026)</li><li><a href="https://occ.gov/news-issuances/bulletins/2025/bulletin-2025-41.html" target="_blank" rel="noopener">OCC Bulletin 2025-41</a> on the US leverage add-on</li><li><a href="https://www.finma.ch/en/news/2025/10/20251015-meldung-bvger-at1/" target="_blank" rel="noopener">FINMA on the AT1 ruling</a> (October 2025). I found no final decision of the Federal Supreme Court</li></ul> In Switzerland parliament is also debating how much CET1 a systemic bank must hold for its foreign subsidiaries; I found no final vote. The Basel minimums, formulas and definitions are standard knowledge. Portfolios and ratios in the examples are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Expected loss and IFRS 9 staging (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

enum Stage { STAGE_1, STAGE_2, STAGE_3 }

record Exposure(String id, BigDecimal ead, BigDecimal pd12m, BigDecimal pdLifetime, BigDecimal lgd,
                BigDecimal pdAtOrigination, int daysPastDue, boolean creditImpaired) {

    Stage stage() {
        if (creditImpaired || daysPastDue > 90) return Stage.STAGE_3;
        // significant increase in credit risk: 30 days past due is a backstop indicator;
        // the relative PD threshold (here: doubled) is the bank's own, documented policy
        boolean sicr = daysPastDue > 30
            || pd12m.compareTo(pdAtOrigination.multiply(BigDecimal.TWO)) > 0;
        return sicr ? Stage.STAGE_2 : Stage.STAGE_1;
    }

    /** Provision: 12-month ECL in stage 1, lifetime ECL in stages 2 and 3. */
    BigDecimal expectedCreditLoss() {
        BigDecimal pd = switch (stage()) {
            case STAGE_1 -> pd12m;
            case STAGE_2 -> pdLifetime;
            case STAGE_3 -> BigDecimal.ONE;           // already defaulted
        };
        return ead.multiply(pd).multiply(lgd).setScale(2, RoundingMode.HALF_UP);
    }
}

// new Exposure("L1", new BigDecimal("1000000"), new BigDecimal("0.02"), new BigDecimal("0.08"),
//              new BigDecimal("0.45"), new BigDecimal("0.015"), 0, false).expectedCreditLoss()
//   -> stage 1:  1,000,000 x 0.02 x 0.45 =  9,000.00
// same loan with pd12m 0.04 (more than double 0.015) -> stage 2: 1,000,000 x 0.08 x 0.45 = 36,000.00`, note: 'Simplified: real ECL discounts cash flows and weights several macroeconomic scenarios. The staging jump from 9,000 to 36,000 without any default is the point.' },
    { title: 'RWA and capital ratios (Postgres)', lang: 'sql', code: `CREATE TABLE exposure (
  exposure_id     bigint        NOT NULL,
  legal_entity    text          NOT NULL,
  counterparty_id text          NOT NULL,           -- one id across all source systems
  asset_class     text          NOT NULL,
  ead             numeric(18,2) NOT NULL,
  risk_weight     numeric(6,4)  NOT NULL,           -- 0.0000 .. 12.5000
  source_system   text          NOT NULL,
  as_of_date      date          NOT NULL,
  PRIMARY KEY (exposure_id, as_of_date)             -- one snapshot per day
);
CREATE TABLE capital (
  legal_entity text, as_of_date date,
  cet1 numeric(18,2), at1 numeric(18,2), tier2 numeric(18,2), leverage_exposure numeric(18,2),
  PRIMARY KEY (legal_entity, as_of_date)
);

WITH r AS (
  SELECT legal_entity, as_of_date, sum(ead * risk_weight) AS rwa
  FROM   exposure GROUP BY legal_entity, as_of_date
)
SELECT c.legal_entity, c.as_of_date, round(r.rwa, 0) AS rwa,
       round(100 * c.cet1 / r.rwa, 2)                       AS cet1_ratio,      -- min 4.5 + buffers
       round(100 * (c.cet1 + c.at1) / r.rwa, 2)             AS tier1_ratio,     -- min 6.0
       round(100 * (c.cet1 + c.at1 + c.tier2) / r.rwa, 2)   AS total_ratio,     -- min 8.0
       round(100 * (c.cet1 + c.at1) / c.leverage_exposure, 2) AS leverage_ratio -- min 3.0
FROM   capital c JOIN r USING (legal_entity, as_of_date)
WHERE  c.as_of_date = date '2026-12-31';

-- Largest counterparties across all source systems (large-exposure view)
SELECT counterparty_id, sum(ead) AS total_ead, count(DISTINCT source_system) AS systems
FROM   exposure WHERE as_of_date = date '2026-12-31'
GROUP  BY counterparty_id ORDER BY total_ead DESC LIMIT 20;`, note: 'Credit-risk RWA only. Market and operational risk add their capital requirement × 12.5 to the denominator.' },
    { title: 'Risk vs finance reconciliation (SQL)', lang: 'sql', code: `-- BCBS 239 in one query: does the risk data add up to the general ledger?
WITH risk AS (
  SELECT legal_entity, gl_account, sum(carrying_amount) AS risk_amount
  FROM   risk_exposure_detail
  WHERE  as_of_date = :d
  GROUP  BY legal_entity, gl_account
), fin AS (
  SELECT legal_entity, gl_account, sum(balance) AS gl_amount
  FROM   gl_balance
  WHERE  as_of_date = :d
  GROUP  BY legal_entity, gl_account
)
SELECT coalesce(r.legal_entity, f.legal_entity) AS legal_entity,
       coalesce(r.gl_account, f.gl_account)     AS gl_account,
       coalesce(f.gl_amount, 0)                 AS gl_amount,
       coalesce(r.risk_amount, 0)               AS risk_amount,
       coalesce(r.risk_amount, 0) - coalesce(f.gl_amount, 0) AS difference
FROM   risk r FULL JOIN fin f USING (legal_entity, gl_account)
WHERE  abs(coalesce(r.risk_amount, 0) - coalesce(f.gl_amount, 0)) > 1000     -- tolerance, per policy
ORDER  BY abs(coalesce(r.risk_amount, 0) - coalesce(f.gl_amount, 0)) DESC;`, note: 'Every remaining difference needs an owner and an explanation (timing, scope, valuation basis). Unexplained differences are what supervisors look for.' }
  ]
});
