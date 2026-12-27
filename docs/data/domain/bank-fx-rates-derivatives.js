IA.register({
  track: 'domain',
  slug: 'bank-fx-rates-derivatives',
  title: 'FX, rates & derivatives',
  tagline: 'A share trade is over in a day or two. A derivative is a contract that stays alive for months or decades: it pays, resets, changes value every day and needs collateral all the way. So the hard part is not booking the trade. It is <b>valuing it every day, reacting to its events, and managing the credit risk of whoever owes you</b>.',
  tldr: {
    problem: 'Derivatives look like pure mathematics, so engineers avoid the business side. But most incidents are plain: a buy that should be a sell, a missing rate fixing, the wrong netting set, a margin call sent on yesterday’s trades.',
    model: 'A derivative is a set of <b>future cash flows that depend on a market price</b>. Its value today is the present value of those flows (<b>mark to market</b>). The change in value is the daily P&amp;L. Whoever is losing owes the other side, so <b>collateral</b> moves to cover it. A legal agreement (ISDA) lets both sides net everything into one number.',
    hook: 'If you pay fixed 3.0% and the market now pays 3.5% for the same term, you own something worth about 0.5% a year for the remaining years.',
    facts: [
      { v: 'F = S × (1+r_quote·t) / (1+r_base·t)', l: 'covered interest parity: the forward FX rate comes from the spot rate and two interest rates, not from a forecast' },
      { v: '€50 million', l: 'maximum initial-margin threshold per pair of groups in the BCBS-IOSCO standard for uncleared derivatives; minimum transfer amount up to €500,000' },
      { v: '1 basis point', l: '0.01%. On 10 million of 5-year swap, one basis point is worth roughly 4,500 (its DV01), depending on the curve' }
    ]
  },
  intro: {
    what: 'A <b>derivative</b> is a contract whose value comes from something else: an exchange rate, an interest rate, a share, a credit event. Companies use them to fix uncertain costs. Investors use them to take or remove risk. Banks quote prices to both and hedge what remains. <b>Exchange-traded</b> derivatives (futures, listed options) are standard and always cleared. <b>OTC</b> (over-the-counter) derivatives are agreed between two parties and can have any terms, which is why their lifecycle needs more software. For order-to-settlement basics see <a href="bank-trade-lifecycle.html">Securities trade lifecycle</a>.',
    analogy: { icon: '🌾', title: 'A farmer and a baker', text: 'They agree in spring to trade wheat at a fixed price in autumn. No money moves in spring. By summer the price has jumped: the baker holds a valuable contract and the farmer owes on it. If the farmer goes bankrupt, the baker loses that value. So they agree to settle the difference in cash every day. That daily payment is variation margin.' },
    steps: [
      { t: 'Agree the legal frame', d: 'Before the first trade the parties sign an <b>ISDA Master Agreement</b> with a <b>Schedule</b> (their choices) and usually a <b>CSA</b> (credit support annex: the collateral terms). All trades under it form one agreement.' },
      { t: 'Quote and trade', d: 'The bank quotes a bid (it buys) and an offer (it sells). The client trades by voice, chat or platform. The trade is captured with direction, notional, rates, dates and conventions.' },
      { t: 'Confirm and report', d: 'Both sides match economic terms electronically and report the trade to a trade repository: see <a href="bank-regulatory-reporting.html">regulatory reporting</a>.' },
      { t: 'Clear or stay bilateral', d: 'Standard swaps go to a <b>CCP</b> (central counterparty), which becomes the buyer to each seller. Others stay between the two parties, with their own margin rules.' },
      { t: 'Value it every day', d: 'Market data builds curves, models give a <b>mark to market</b>, and the change since yesterday is explained by risk factors.' },
      { t: 'Exchange margin', d: '<b>Variation margin</b> (VM) covers what has been lost already. <b>Initial margin</b> (IM) covers what could be lost while closing out a defaulted party.' },
      { t: 'Process lifecycle events', d: 'Rate resets, fixings, coupon payments, option exercise, partial termination, novation to another party, compression. Each event changes the trade and must be booked once.' },
      { t: 'End it', d: 'The trade matures, is exercised, is terminated early for a cash amount, or is closed out after a default with one net payment.' }
    ],
    widget: 'bank-fx-rates-derivatives-intro',
    terms: [
      ['notional', 'The amount used to calculate payments. In an interest-rate swap it never changes hands.'],
      ['spot / forward', 'Spot: exchange now (most pairs settle in two business days, USD/CAD in one). Forward: exchange later at a rate fixed today.'],
      ['pip', 'The usual smallest quoted step in FX: 0.0001 for most pairs, 0.01 for yen pairs.'],
      ['FX swap', 'Buy a currency spot and sell it forward in one deal. Economically a secured loan in one currency against the other.'],
      ['IRS', 'Interest-rate swap: one side pays a fixed rate, the other a floating rate, on the same notional.'],
      ['MtM', 'Mark to market: what the contract is worth at today’s prices. Positive means the other side owes you.'],
      ['DV01', 'Change in value when rates move by one basis point.'],
      ['CSA', 'Credit support annex to the ISDA agreement: eligible collateral, thresholds, timing, interest on cash collateral.'],
      ['netting set', 'All trades that can legally be offset against each other if the counterparty defaults.'],
      ['novation', 'Replacing one party of a trade by another, with the consent of all three.'],
      ['compression', 'Terminating offsetting trades to reduce gross notional while keeping net risk (nearly) unchanged.'],
      ['XVA', 'A family of price adjustments: CVA for the other side’s credit risk, DVA for your own, FVA for funding, MVA for margin, KVA for capital.']
    ]
  },
  visual: {
    title: 'Swap value and margin explorer',
    caption: 'You hold one interest-rate swap. Change the market rate and see the yearly net cash flows, the mark to market and the variation margin call that follows. The model is deliberately simple: yearly payments and one flat rate for every maturity. Real systems use quarterly or yearly schedules, a full curve and collateral-based discounting.'
  },
  gotchas: [
    { trap: 'Mixing up base and quote currency', why: 'EUR/USD 1.10 means 1 euro costs 1.10 dollars. The first currency is the <b>base</b>. A client “buying EUR/USD” buys euros and sells dollars. Multiplying where you should divide gives a wrong but plausible number.', fix: 'Store currency pair, base amount, quote amount, direction and rate as separate typed fields. Validate that quote amount = base amount × rate within rounding, and keep the agreed amounts as the truth.' },
    { trap: 'Treating a forward rate as a forecast', why: 'If USD rates are above EUR rates, the euro trades higher in the forward market. That only offsets the interest difference. If it did not, anyone could borrow one currency, lend the other and lock in a gain.', fix: 'Compute forwards from spot and rates and flag deviations. Small persistent gaps (the cross-currency basis) are real market data, so take them as an input and not as an error.' },
    { trap: 'Quoting notional as risk', why: 'A 100 million one-month swap and a 100 million thirty-year swap have the same notional and very different risk. Notional is also counted again when a trade is novated to a CCP.', fix: 'Report DV01, vega and current exposure per netting set. Use notional for activity, fees and regulatory thresholds only.' },
    { trap: 'Netting trades that cannot legally be netted', why: 'Exposure drops from gross to net only if the agreement is enforceable in the counterparty’s country and the trade is covered by it. A trade booked under the wrong entity is outside the netting set.', fix: 'Make agreement and netting set explicit keys on each trade, backed by a legal opinion flag. Default to <b>no netting</b> when it is missing.' },
    { trap: 'Confusing variation and initial margin', why: 'VM settles today’s loss and flows to the party that is winning. IM protects against future moves during close-out, is posted by <b>both</b> sides under the uncleared margin rules and is held segregated.', fix: 'Model them as separate agreements, balances and calls. Never offset one against the other and never treat received IM as the bank’s free cash.' },
    { trap: 'Applying a fixing twice, or not at all', why: 'Many trades depend on the same published rate. If the feed is late, corrected or run twice, thousands of cash flows are wrong together.', fix: 'Store fixings by index, date and version. Generate cash flows from them idempotently, and run a daily report of <b>expected fixings that are missing</b> before payments are released.' },
    { trap: 'Accepting a large “unexplained” P&amp;L', why: 'If risk factors explain 5,900 of a 6,050 change, 150 is noise. If they explain 5,900 of 60,000, a trade was booked wrongly, a curve is broken or a risk is missing.', fix: 'Run P&amp;L explain daily with thresholds per desk. Show new trades, amendments, market moves, time decay and unexplained separately. A big unexplained amount blocks sign-off.' }
  ],
  scenarios: [
    { title: 'The hedge doubled the risk', symptom: 'A desk’s DV01 is twice the expected size the morning after a large client trade. The P&amp;L swings violently.', cause: 'The client swap was captured from the client’s point of view: “client pays fixed”. The booking template read it as “we pay fixed”. The hedge then went in the same direction instead of the opposite one.', fix: 'Store payer and receiver as <b>party references</b> on each leg, never as a buy/sell flag whose meaning depends on the viewpoint. Compare the DV01 of a client trade and its hedge at booking: the two should largely cancel.' },
    { title: 'Margin dispute with a counterparty', symptom: 'You call 4.0 million. The counterparty agrees to 1.2 million only. The same difference returns every morning.', cause: 'The portfolios do not match: a novated trade was removed on one side only. The market data was fine.', fix: 'Pay the undisputed amount, open a dispute with a deadline and run a <b>portfolio reconciliation</b> on trade id (UTI), direction, notional, dates and MtM. Sort by valuation difference: usually a few trades explain all of it.', fixCode: `-- Which trades explain the difference with the counterparty?
SELECT coalesce(o.uti, t.uti) AS uti,
       o.mtm AS our_mtm, -t.mtm AS their_mtm_mirrored,
       coalesce(o.mtm, 0) + coalesce(t.mtm, 0) AS difference,
       CASE WHEN t.uti IS NULL THEN 'missing at counterparty'
            WHEN o.uti IS NULL THEN 'missing in our books'
            WHEN o.notional <> t.notional OR o.end_date <> t.end_date THEN 'terms differ'
            ELSE 'valuation only' END AS reason
FROM   our_portfolio o FULL JOIN their_portfolio t USING (uti)
WHERE  abs(coalesce(o.mtm, 0) + coalesce(t.mtm, 0)) > 10000
ORDER  BY abs(coalesce(o.mtm, 0) + coalesce(t.mtm, 0)) DESC;`, lang: 'sql' },
    { title: 'Floating payments calculated with a stale rate', symptom: 'After a public holiday 1,800 swaps pay interest based on the previous day’s rate. Counterparties reject the payments.', cause: 'The rate feed had no value for the date. The service used “last known value” as a silent default, and the fixing calendar was not the calendar named in the contracts.', fix: 'No silent fallback. A missing fixing stops the cash flow and raises an alert. Holiday calendars and fallback rules are contract data. After the correction, recalculate from the stored fixing version and send only the difference.' },
    { title: 'A default shows the netting set was wrong', symptom: 'A counterparty fails. The exposure report said 7 million. The close-out team finds 16 million owed under valid claims and 9 million that the administrator refuses to offset.', cause: 'Trades had been booked with two legal entities of the same group and netted together because they shared one client id.', fix: 'Netting works per <b>legal agreement between two legal entities</b>. Group-level views may add exposures but must not offset them without a cross-netting agreement. Test the hierarchy with a yearly close-out exercise.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'EUR/USD spot is 1.1000. One-year rates are 4% for USD and 2% for EUR (simple interest, 360 days on an ACT/360 basis). What is the fair forward, and what is the forward premium in pips?', code: `import java.math.*;

public class Main {
    public static void main(String[] a) {
        BigDecimal spot = new BigDecimal("1.1000");
        BigDecimal usd = new BigDecimal("0.04"), eur = new BigDecimal("0.02");
        BigDecimal t = BigDecimal.valueOf(360).divide(BigDecimal.valueOf(360));
        BigDecimal fwd = spot.multiply(BigDecimal.ONE.add(usd.multiply(t)))
            .divide(BigDecimal.ONE.add(eur.multiply(t)), 4, RoundingMode.HALF_UP);
        BigDecimal pips = fwd.subtract(spot).movePointRight(4).setScale(0);
        System.out.println(fwd + " " + pips);
    }
}`, options: ['1.0788 -212', '1.1216 216', '1.1220 220', '1.1000 0'], answer: 1, run: true, expect: '1.1216 216', explain: '1.10 × 1.04 / 1.02 = <b>1.1216</b>. Check with money: 1,000,000 euro invested at 2% gives 1,020,000. Changed to 1,100,000 dollars and invested at 4% it gives 1,144,000. 1,144,000 / 1,020,000 = 1.1216. Both routes must end equal.' },
    { kind: 'predict', q: 'You pay fixed 3.00% on 10,000,000 with five yearly payments left. The market rate for the same swap is now 3.50%, and we discount everything at a flat 3.50%. What is the swap worth to you?', code: `import java.math.*;

public class Main {
    public static void main(String[] a) {
        MathContext mc = new MathContext(20);
        BigDecimal notional = new BigDecimal("10000000");
        BigDecimal ours = new BigDecimal("0.0300"), market = new BigDecimal("0.0350");
        BigDecimal annuity = BigDecimal.ZERO;
        for (int y = 1; y <= 5; y++)
            annuity = annuity.add(BigDecimal.ONE.divide(BigDecimal.ONE.add(market).pow(y), mc));
        BigDecimal value = market.subtract(ours).multiply(notional).multiply(annuity);
        System.out.println(annuity.setScale(4, RoundingMode.HALF_UP) + " " + value.setScale(0, RoundingMode.HALF_UP));
    }
}`, options: ['5.0000 250000', '4.5151 -225753', '4.5151 225753', '4.5797 228985'], answer: 2, run: true, expect: '4.5151 225753', explain: 'You pay 50,000 a year less than a new swap would cost. The present value of 50,000 for five years is 50,000 × 4.5151 = <b>225,753</b>. It is positive for you because you locked in the lower rate, so the counterparty should post variation margin.' },
    { kind: 'predict', q: 'Variation margin with zero threshold and a minimum transfer amount of 500,000. Exposure moves over three days. Which calls are made?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        long mta = 500_000, held = 1_900_000;
        List<String> calls = new ArrayList<>();
        for (long exposure : new long[] { 2_300_000, 2_600_000, 1_500_000 }) {
            long move = exposure - held;                      // positive: call, negative: return
            if (Math.abs(move) >= mta) {
                calls.add((move > 0 ? "call " : "return ") + Math.abs(move));
                held = exposure;
            } else calls.add("none");
        }
        System.out.println(calls + " " + held);
    }
}`, options: ['[call 400000, call 300000, return 1100000] 1500000', '[none, call 300000, return 1100000] 1500000', '[none, call 700000, return 600000] 2000000', '[none, call 700000, return 1100000] 1500000'], answer: 3, run: true, expect: '[none, call 700000, return 1100000] 1500000', explain: 'Day 1 needs 400,000, below the minimum, so nothing moves. Day 2 compares with what is <b>actually held</b> (1.9 million) and calls the full 700,000. Day 3 returns 1,100,000. The minimum avoids tiny transfers; it is not a permanent deduction.' },
    { kind: 'predict', q: 'An option desk has delta 5,000 per 1.00 move, gamma 200, theta −1,500 per day and vega 3,000 per volatility point. The share rises by 2.00 and volatility falls by 1 point. The actual P&amp;L is 6,050. What is explained and unexplained?', code: `public class Main {
    public static void main(String[] a) {
        long delta = 5000, gamma = 200, theta = -1500, vega = 3000;
        long move = 2, volMove = -1, actual = 6050;
        long explained = delta * move + gamma * move * move / 2 + theta + vega * volMove;
        System.out.println(explained + " " + (actual - explained));
    }
}`, options: ['5900 150', '10400 -4350', '8900 -2850', '5500 550'], answer: 0, run: true, expect: '5900 150', explain: 'Delta 10,000 + gamma ½ × 200 × 2² = 400 + theta −1,500 + vega −3,000 = <b>5,900</b>. The remaining 150 comes from effects this simple formula ignores.' },
    { kind: 'concept', q: 'With one counterparty you have three trades worth +12, −9 and +4 million to you, under one enforceable ISDA agreement. It defaults. What is your claim?', options: ['16 million, and you pay 9 million', '4 million', '25 million', '7 million'], answer: 3, explain: 'Close-out netting ends all trades and turns them into one amount: 12 − 9 + 4 = <b>7 million</b>. Without netting an administrator could demand your 9 and treat your 16 as an unsecured claim.' },
    { kind: 'concept', q: 'A company buys a 1.10 EUR/USD call option for 20,000 dollars on 1 million euros. At expiry the spot rate is 1.07. What does it do?', options: ['Lets it expire and loses only the 20,000 premium', 'Exercises and loses 30,000', 'Must buy euros at 1.10', 'Gets the premium back'], answer: 0, explain: 'A call is the <b>right</b>, not the duty, to buy at the strike. Buying in the market at 1.07 is cheaper. A forward at 1.10 would have been an obligation, costing 30,000 against the market but without a premium.' },
    { kind: 'scenario', q: 'A bank wants to leave a bilateral swap. A third bank takes its place with everyone’s agreement. What must the system do?', options: ['Change the counterparty name on the trade', 'Delete the trade', 'Terminate the old trade for the bank that leaves, create a new trade between the other two, link both by the novation event and report each', 'Book an opposite trade and keep both'], answer: 2, explain: 'This is <b>novation</b>. The parties change, so the trade gets a new identity and new reporting. Editing the name destroys the history. Booking an opposite trade removes market risk but leaves two sets of credit exposure.' },
    { kind: 'concept', q: 'Which statement about CVA is right?', options: ['It is a fee paid to a CCP', 'It is the expected loss from the counterparty defaulting while it owes you, so it lowers the value of the trade', 'It is the same as variation margin', 'It rises when the counterparty’s credit improves'], answer: 1, explain: 'CVA ≈ LGD × expected exposure × default probability. Rough example without discounting: average exposure 2 million, 1.5% a year for 5 years, 60% loss → <b>90,000</b>. Daily variation margin shrinks the exposure and so shrinks CVA.' }
  ],
  interview: [
    { q: 'Explain an FX forward and why its rate differs from spot.', a: 'It fixes today the rate for an exchange on a future date. The rate follows from <b>covered interest parity</b>: holding euros at the euro rate must give the same result as changing to dollars, holding them at the dollar rate and changing back at the forward. With spot 1.10, USD 4% and EUR 2%, the one-year forward is 1.1216. The euro is dearer forward only because it earns less interest meanwhile.', fu: 'Does it hold exactly? Not always. The gap is the cross-currency basis: it reflects demand for dollar funding and balance-sheet cost.', lvl: 'core' },
    { q: 'What is the difference between an FX swap and a cross-currency swap?', a: 'An FX swap is a spot deal plus the opposite forward: two exchanges of principal and no interest in between, usually for days or months. It is a funding tool. A cross-currency swap runs for years: principal is exchanged at the start and the end, and both sides pay interest in their currency in between. A <b>non-deliverable forward</b> (NDF) settles only the difference in cash, used where a currency cannot be delivered freely.', lvl: 'deep' },
    { q: 'Walk me through an interest-rate swap with numbers.', a: 'Notional 10 million. I pay fixed 3.0% and receive floating. If the floating rate sets at 3.5% for the year, I receive 350,000 and pay 300,000; if both fall on the same date, one net payment of 50,000 comes to me. The notional is never exchanged. A company with a floating loan uses this to turn it into a fixed one. At the start a fair swap is worth about zero because the fixed rate is set to the market <b>par rate</b>. From then on its value moves with rates.', lvl: 'core' },
    { q: 'Forward, future, swap, option: compare them.', a: '<b>Forward</b>: private obligation, one exchange in the future. <b>Future</b>: the same idea, standardised, traded on an exchange and margined daily. <b>Swap</b>: a series of exchanges. <b>Option</b>: a right for the buyer and an obligation for the seller, so the buyer pays a premium. The option buyer can lose at most the premium. The seller can lose much more.', lvl: 'core' },
    { q: 'Explain the Greeks without formulas.', a: '<ul><li><b>Delta</b>: how much the value moves when the underlying moves by one. It tells you how much to hedge.</li><li><b>Gamma</b>: how fast delta itself changes. High gamma means the hedge gets old quickly.</li><li><b>Vega</b>: sensitivity to expected volatility.</li><li><b>Theta</b>: value lost as one day passes.</li><li><b>Rho</b>: sensitivity to interest rates.</li></ul>An option buyer normally has positive gamma and pays for it with negative theta.', lvl: 'deep' },
    { q: 'What is P&L explain and why do banks insist on it?', a: 'Actual P&amp;L is today’s value minus yesterday’s, plus cash. Explain splits it into market moves times yesterday’s sensitivities, passing of time, new and changed trades, and a remainder. A small remainder shows that the risk numbers used for hedging and limits describe the real portfolio. A large one signals a booking error, bad data or a missing risk factor. It is signed off daily by a control team outside the desk (product control).', lvl: 'deep' },
    { q: 'What do the ISDA Master Agreement and the CSA do?', a: 'The Master Agreement holds the general terms: payments, events of default, termination, and the principle that <b>all transactions form one single agreement</b>, which supports netting. The 1992 and 2002 versions are both in use. The Schedule records the parties’ choices. The CSA covers collateral: eligible assets and haircuts, threshold, minimum transfer amount, valuation time, interest on cash. Each trade has only a short confirmation. For systems these terms must be structured data, because margin, valuation and close-out all depend on them.', lvl: 'core' },
    { q: 'Variation margin versus initial margin, cleared versus bilateral?', a: 'VM covers the current value and moves daily, with a zero threshold in the bilateral rules for covered firms. IM covers possible moves until a defaulted portfolio is closed. Cleared trades: the CCP sets IM by its own model and calls members. Bilateral: larger firms must exchange IM in both directions, held segregated, once their average notional is above the scope level (8 billion in EUR or USD in the final phase since September 2022). The threshold is up to 50 million between two groups. In August 2026 the EU authorities proposed to drop IM for firms that fall below the 8 billion size limit, also for existing trades; this is not law yet. Many firms calculate it with the industry model ISDA SIMM. Physically settled FX forwards and swaps are outside the standard’s IM requirement.', fu: 'So why is IM often not posted at all? Calculated IM may stay below the threshold, but you must still monitor it.', lvl: 'deep' },
    { q: 'Why clear through a CCP, and what new risk does it create?', a: 'The CCP nets a member’s trades with all other members, demands margin and shares extreme losses through a default fund. That replaces a web of bilateral exposures. The risk becomes concentrated: the CCP is critical, and members face large liquidity demands because calls rise in stressed markets, sometimes intraday. Clearing is mandatory for certain standard swaps in the US, EU, UK, Switzerland and elsewhere. EU firms above set limits must also keep an <b>active account</b> at an EU CCP for some euro and zloty rate products since June 2025.', lvl: 'deep' },
    { q: 'How would you model lifecycle events?', a: 'Immutable events on a versioned trade: <code>before state + event → after state</code>. Event types are a closed set: execution, reset, fixing, payment, exercise, partial termination, novation, compression, amendment, correction, expiry. Each has an effective date, a booking time, a source and an idempotency key. The current trade is a projection. This lets me rebuild the state as it was known on any date. The open <b>Common Domain Model</b> (CDM), started by ISDA and hosted at FINOS, uses this pattern; <b>FpML</b> is the older XML standard for messages.', fu: 'Amendment or correction? An amendment is a new agreement from a date. A correction says the booking was wrong from the start. They have different accounting and reporting effects.', lvl: 'deep' },
    { q: 'What is compression?', a: 'Dealers end up with thousands of offsetting swaps. In a compression run participants submit portfolios and tolerances, and the service proposes to terminate or replace trades so that net risk stays within tolerance. Example: pay fixed 100, receive fixed 80 and pay fixed 30 on identical terms becomes one pay-fixed trade of 50; gross notional falls from 210 to 50. It lowers operational load and capital linked to notional. Technically it is a bulk event that must apply completely or not at all.', lvl: 'deep' },
    { q: 'What is XVA in plain words?', a: 'The textbook price assumes no default and free funding. XVA corrects that. <b>CVA</b>: the other side may default while it owes me. <b>DVA</b>: the mirror for my own default. <b>FVA</b>: I must fund a trade that is not fully collateralised. <b>MVA</b>: the cost of funding initial margin. <b>KVA</b>: the cost of capital over the life. They are computed per netting set over many simulated futures, which is why XVA is one of the heaviest calculations in a bank.', lvl: 'deep' },
    { q: 'What is a structured product? Give an example.', a: 'A note that packages a bond with options. A <b>reverse convertible</b> pays a high coupon because the investor has sold a put option to the issuer. Take 100,000 with an 8% coupon and strike 100. If the share ends at 105 the investor gets 108,000. If it ends at 80 the investor gets shares worth 80,000 plus 8,000, a loss of 12,000. The investor also carries the issuer’s credit risk. Suitability checks are in <a href="bank-wealth-management.html">wealth management</a>.', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: 'Checked by web search in December 2026 from search extracts, not from the full documents: <ul><li><a href="https://www.bis.org/bcbs/publ/d499.pdf" target="_blank" rel="noopener">BCBS-IOSCO, Margin requirements for non-centrally cleared derivatives</a>: threshold, minimum transfer amount, FX exemption</li><li><a href="https://www.cmegroup.com/trading/otc/uncleared-margin-rules.html" target="_blank" rel="noopener">CME, uncleared margin rules</a>: final phase in September 2022</li><li><a href="https://www.fma.gv.at/en/capital-markets/emir/emir-3-active-ccp-account-aar/" target="_blank" rel="noopener">Austrian FMA on the EMIR 3 active account</a>: since June 2025</li><li><a href="https://www.esma.europa.eu/node/234422" target="_blank" rel="noopener">EBA, EIOPA and ESMA on bilateral margin</a> (3 August 2026): draft technical standards, still to be adopted by the Commission</li><li><a href="https://www.isda.org/cdm/" target="_blank" rel="noopener">ISDA on the CDM</a></li></ul> Each jurisdiction writes its own version of the margin standard, so check local limits. Rates and prices in the examples are invented. The pricing relations are standard.', lvl: 'core' }
  ],
  code: [
    { title: 'Trade events as sealed types (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.*;

record Swap(String uti, String fixedPayerLei, String floatPayerLei, BigDecimal notional,
            BigDecimal fixedRate, String floatIndex, LocalDate end, Status status, int version) {
    enum Status { ACTIVE, TERMINATED, NOVATED, MATURED }
    Swap with(BigDecimal newNotional, Status s) {
        return new Swap(uti, fixedPayerLei, floatPayerLei, newNotional, fixedRate, floatIndex, end, s, version + 1);
    }
}

sealed interface TradeEvent permits PartialTermination, Novation, Maturity {
    String eventId();                       // idempotency key
    LocalDate effective();                  // when it is true in the contract
    Instant bookedAt();                     // when we learned about it
}
record PartialTermination(String eventId, LocalDate effective, Instant bookedAt, BigDecimal reduceBy, BigDecimal fee) implements TradeEvent {}
record Novation(String eventId, LocalDate effective, Instant bookedAt, String leavingLei, String joiningLei, String newUti) implements TradeEvent {}
record Maturity(String eventId, LocalDate effective, Instant bookedAt) implements TradeEvent {}

final class Lifecycle {
    static Swap apply(Swap s, TradeEvent e) {
        if (s.status() != Swap.Status.ACTIVE) throw new IllegalStateException(s.uti() + " is " + s.status());
        return switch (e) {
            case PartialTermination p -> {
                BigDecimal left = s.notional().subtract(p.reduceBy());
                if (left.signum() < 0) throw new IllegalArgumentException("cannot reduce below zero");
                yield s.with(left, left.signum() == 0 ? Swap.Status.TERMINATED : Swap.Status.ACTIVE);
            }
            case Novation n -> s.with(BigDecimal.ZERO, Swap.Status.NOVATED);     // the new trade has n.newUti()
            case Maturity m -> s.with(BigDecimal.ZERO, Swap.Status.MATURED);
        };
    }
}`, note: 'Payer and receiver are legal entities (LEI), not “buy” or “sell”. The sealed interface makes the compiler complain when someone adds an event type and forgets to handle it.' },
    { title: 'Margin call per netting set (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

record Csa(String nettingSetId, BigDecimal threshold, BigDecimal minTransfer, boolean nettingEnforceable) {}
record MarginCall(String nettingSetId, BigDecimal exposure, BigDecimal held, BigDecimal move) {}

final class VariationMargin {
    /** @param held collateral we hold (positive) or have posted (negative) */
    static MarginCall compute(Csa csa, List<BigDecimal> tradeMtms, BigDecimal held) {
        if (!csa.nettingEnforceable()) throw new IllegalStateException("route to manual: no netting opinion");
        BigDecimal mtm = tradeMtms.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal over = mtm.abs().subtract(csa.threshold()).max(BigDecimal.ZERO);
        BigDecimal required = mtm.signum() < 0 ? over.negate() : over;
        BigDecimal move = required.subtract(held);                 // > 0: ask for it, < 0: give or return
        if (move.abs().compareTo(csa.minTransfer()) < 0) move = BigDecimal.ZERO;
        return new MarginCall(csa.nettingSetId(), mtm, held, move);
    }
}`, note: 'Collateral that is agreed but not yet settled must be included in “held”. Otherwise tomorrow’s run calls the same money twice.' },
    { title: 'Fixings and missing resets (Postgres)', lang: 'sql', code: `CREATE TABLE fixing (
  index_name text, fixing_date date, version int NOT NULL DEFAULT 1,
  rate numeric(12,8) NOT NULL, source text NOT NULL, received_at timestamptz NOT NULL,
  PRIMARY KEY (index_name, fixing_date, version)          -- a correction is a new version
);
CREATE TABLE swap_cashflow (
  uti text, leg text CHECK (leg IN ('FIXED','FLOAT')), period_no int,
  index_name text, fixing_date date, pay_date date NOT NULL,
  notional numeric(20,2) NOT NULL, year_fraction numeric(12,10) NOT NULL, spread numeric(12,8) NOT NULL DEFAULT 0,
  amount numeric(20,2), fixing_version int, status text NOT NULL DEFAULT 'PROJECTED',
  PRIMARY KEY (uti, leg, period_no)
);

-- Morning control: cash flows whose fixing should exist by now but does not
SELECT c.index_name, c.fixing_date, count(*) AS cashflows, sum(c.notional) AS notional, min(c.pay_date) AS first_payment
FROM   swap_cashflow c
LEFT   JOIN fixing f USING (index_name, fixing_date)
WHERE  c.leg = 'FLOAT' AND c.status = 'PROJECTED' AND c.fixing_date < current_date AND f.index_name IS NULL
GROUP  BY c.index_name, c.fixing_date
ORDER  BY first_payment;

-- Apply the latest version once; running it twice changes nothing
UPDATE swap_cashflow c
SET    amount = round(c.notional * (f.rate + c.spread) * c.year_fraction, 2), fixing_version = f.version, status = 'FIXED'
FROM  (SELECT DISTINCT ON (index_name, fixing_date) * FROM fixing ORDER BY index_name, fixing_date, version DESC) f
WHERE  c.index_name = f.index_name AND c.fixing_date = f.fixing_date AND c.leg = 'FLOAT' AND c.status = 'PROJECTED';`, note: 'This shows one fixing per period. Compounded overnight rates need one row per day in the period and a calculation over all of them.' }
  ]
});
