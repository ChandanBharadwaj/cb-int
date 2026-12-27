IA.register({
  track: 'domain',
  slug: 'am-fixed-income',
  title: 'Fixed income for engineers',
  tagline: 'A bond is a <b>loan cut into tradable pieces</b>: a schedule of fixed payments that somebody can buy today. Everything else on a bond desk (yield, duration, spread, accrued interest) is a way to compare one schedule of payments with another, or to work out who is owed what on a given day.',
  tldr: {
    problem: 'Equity systems break when bonds arrive. There is no single exchange price, the amount paid is not price × quantity, the outstanding balance can shrink on its own, and two bonds of the same company behave differently. A developer who treats a bond like a stock with a coupon produces wrong settlement amounts, wrong risk and wrong income.',
    model: 'Price = the <b>present value of the promised cash flows</b> at the market yield. Yield up, price down. The size of the move is <b>duration</b>; the curve in that relationship is <b>convexity</b>. The quoted <b>clean price</b> leaves out interest earned since the last coupon; the buyer pays the <b>dirty price</b>, which includes it. The yield above a government bond of the same maturity is the <b>spread</b>: pay for credit, liquidity and options.',
    hook: 'If yields rise by 1 percentage point, a bond with modified duration 4.3 loses <b>about 4.3%</b> of its value. Cash paid = clean price + accrued interest, always from the bond’s <b>own day count</b>.',
    facts: [
      { v: 'ΔP/P ≈ −D·Δy + ½·C·Δy²', l: 'price change from modified duration D and convexity C: the formula behind every rate-risk report' },
      { v: '30/360 · Act/Act · Act/360', l: 'the usual day counts for US corporate bonds, US Treasury notes and bonds, and money-market or floating-rate instruments' },
      { v: 'BBB− / Baa3', l: 'the lowest investment-grade rating (S&amp;P and Fitch / Moody’s). One notch lower is high yield' }
    ]
  },
  intro: {
    what: 'When a government, a company or a city needs money it can sell <b>bonds</b>. Each bond has a <b>face value</b> (par, often 1,000 per bond), a <b>coupon</b> (the yearly interest rate on face), and a <b>maturity</b> (the day the face is repaid). A 5-year bond with a 5% coupon pays 2.50 per 100 of face every six months and 100 at the end. After issue the bond trades between investors at whatever price the market agrees. The coupon never changes, so when new bonds offer a higher rate the old bond must get cheaper to compete. That is the whole reason price and yield move in opposite directions. An asset manager holds bonds in funds, mandates and pension accounts; the identifiers and vendor feeds behind them are covered in <a href="am-reference-data.html">reference data</a>, and how their value enters a fund is in <a href="am-nav-fund-accounting.html">NAV &amp; fund accounting</a>.',
    analogy: { icon: '🏠', title: 'Buying a flat with a fixed rent', text: 'You own a flat rented out for a fixed 5,000 a year with years left on the lease. If similar flats now rent for 6,000, nobody pays you full price for yours. You must drop the price until 5,000 a year on the lower price is as good a deal as 6,000 on the full one. The longer the fixed lease, the bigger the discount. That is price, yield and duration. And if you sell halfway through a month, the buyer hands you half a month of rent: that is accrued interest.' },
    steps: [
      { t: 'Issue', d: 'Banks run the sale of a new corporate or municipal bond (the <b>primary market</b>); governments use auctions. The asset manager sends an indication of interest and receives an allocation, often less than it asked for. Terms are fixed in the offering document.' },
      { t: 'Set up the security', d: 'The bond gets an identifier and a full set of terms: coupon, day count, payment dates, call schedule, currency, seniority, ratings. Every later calculation reads these fields.' },
      { t: 'Find a counterparty', d: 'Most bonds trade <b>over the counter (OTC)</b>: there is no central order book. The trader sends a <b>request for quote (RFQ)</b> to several dealers on an electronic platform, or calls them.', code: 'RFQ: BUY 5,000,000 ACME 5% 2031\nDealer A 95.82 | B 95.74 | C 95.90 | D no quote\n→ lift B at 95.74 (lowest offer)' },
      { t: 'Work out the cash', d: 'The agreed price is clean. Add accrued interest for the days since the last coupon to get the settlement amount.', code: 'principal = 5,000,000 × 95.74%      = 4,787,000.00\naccrued   = 5,000,000 × 5% × 106/360 =    73,611.11\npay                                  = 4,860,611.11' },
      { t: 'Report and settle', d: 'In the US the dealers report the trade to FINRA’s <b>TRACE</b> system, which publishes prices. The buyer allocates across funds and the trade settles, normally T+1 for US corporate and government bonds (since May 2024 for corporates).' },
      { t: 'Hold and value', d: 'Interest accrues daily. Because many bonds do not trade on a given day, a vendor supplies an <b>evaluated price</b>. Risk systems recompute duration and spread from it.' },
      { t: 'Process events', d: 'Coupons, partial repayments on mortgage pools (factor changes), rate resets on floaters, calls, rating changes, tender offers.' },
      { t: 'End', d: 'The bond matures and repays face, is called early, is sold, or <b>defaults</b> and becomes a recovery claim.' }
    ],
    widget: 'am-fixed-income-intro',
    terms: [
      ['Par / face', 'The amount repaid at maturity and the base for the coupon. Prices are quoted per 100 of face.'],
      ['Clean / dirty price', 'Clean: quoted, without accrued interest. Dirty (full, invoice): clean plus accrued, what the buyer pays.'],
      ['Current yield', 'Annual coupon ÷ clean price. Ignores the gain or loss to par, so it is only a rough income measure.'],
      ['Yield to maturity (YTM)', 'The one discount rate that makes the present value of all promised payments equal the dirty price.'],
      ['Yield to worst (YTW)', 'The lowest yield over all dates on which the issuer could repay: maturity and every call date.'],
      ['Modified duration', 'Approximate % price change for a 1 percentage point change in yield.'],
      ['DV01 (PV01)', 'Money gained or lost for a 1 basis point (0.01%) move in yield. The unit traders and hedgers use.'],
      ['Convexity', 'How duration itself changes as yields move. Positive for plain bonds, often negative for callables and mortgages.'],
      ['Spread', 'Yield above a reference curve. G-spread: over government bonds. OAS: after removing the value of embedded options.'],
      ['Factor', 'The fraction of a mortgage or asset-backed pool’s original face still outstanding, e.g. 0.6235.'],
      ['Evaluated price', 'A vendor’s estimate of today’s fair price built from trades and quotes in similar bonds.']
    ]
  },
  visual: {
    title: 'Price-yield curve, duration line and the convexity error',
    caption: 'The curve is the true price of a bond at every yield. The straight line is what duration alone predicts from today’s yield. Set the bond, then drag the yield shock: the vertical gap between line and curve is the error you make by ignoring convexity. It is small for a small shock and grows with the square of the move.'
  },
  gotchas: [
    { trap: 'Computing the trade amount as price × quantity', why: 'Bond prices are per 100 of face and exclude accrued interest. 5,000,000 face at 95.74 is 4,787,000, not 478,700,000, and the buyer also pays 73,611.11 of accrued.', fix: 'Net money = face × (current factor) × clean / 100 + accrued − or + fees. Keep principal, accrued and total as separate stored fields: accounting books them to different accounts.' },
    { trap: 'One day-count function for all bonds', why: 'Same bond terms, same dates, three answers. A 5% semi-annual coupon, last paid 15 March, settling 1 July, on 10,000,000 face: 30/360 gives 106 days and <b>147,222.22</b>; Act/Act gives 108 of 184 days and <b>146,739.13</b>; Act/360 gives 108/360 and <b>150,000.00</b>.', fix: 'Day count is an attribute of the bond, implemented as a strategy type. Test against vendor or exchange-published accrued values, including 31st-of-month and February cases.' },
    { trap: 'Reading current yield as the return', why: 'A 5% bond at 104 has a current yield of 5 / 104 = 4.81%. But you will get back only 100, so held for five years the yield to maturity is 4.11%. If it can be called at 100 in two years, the yield to that call is 2.93%.', fix: 'Quote yield to worst for callable bonds bought above par: here <b>2.93%</b>. Show the date that produces the worst yield.' },
    { trap: 'Using duration for a large rate move', why: 'Duration is the slope at one point. For the 5-year 5% bond yielding 6% (price 95.735, duration 4.341), a rise of 1 point gives a duration estimate of 91.579, but the true price is 91.683.', fix: 'Add the convexity term: 95.735 × (1 − 0.04341 + ½ × 22.30 × 0.01²) = 91.685, within 0.002. For stress tests with big shocks, reprice the cash flows in full.' },
    { trap: 'Treating mortgage bonds like corporate bonds', why: 'US homeowners can usually repay early, and they do so when rates fall. The pool then shrinks just when a high coupon is most valuable, and it extends when rates rise. Price gains are capped: <b>negative convexity</b>. YTM is not meaningful without a prepayment assumption.', fix: 'Use option-adjusted duration and spread from a prepayment model. Store original face, factor and current face with effective dates, never just “quantity”.' },
    { trap: 'Assuming the last traded price is today’s price', why: 'Many corporate and municipal bonds go days or weeks without a trade, and small trades print at worse prices than large ones. “Last price” can be both old and unrepresentative.', fix: 'Use evaluated prices with a timestamp and source, check staleness (same price for N days while the curve moved), and keep a price-challenge workflow with the vendor.' },
    { trap: 'Keeping accrual running on a defaulted bond', why: 'When a payment is missed, the market usually trades the bond <b>flat</b>, meaning without accrued interest. A fund that keeps accruing 5% a year is reporting income it will probably never receive.', fix: 'A status on the bond (performing, non-accrual, defaulted) that drives the accrual engine, plus a decision on writing off income already accrued. Both need approval and an audit record.' },
    { trap: 'Taking one agency’s rating as “the” rating', why: 'Agencies disagree and use different scales. A mandate that says “investment grade” must define whether that means the highest, middle or lowest of the available ratings, or an internal one.', fix: 'Store each agency’s rating with its dates; compute the composite rating by a rule attached to the mandate. A downgrade then triggers a <a href="am-order-lifecycle.html">compliance</a> re-test, not a manual hunt.' }
  ],
  scenarios: [
    { title: 'Factor file processed twice', symptom: 'A mortgage fund’s cash forecast is 5,500 too high per million of original face and the position no longer matches the custodian.', cause: 'The factor went from 0.6235 to 0.6180. The vendor resent the file with a new file name. The job calculated the paydown as “stored factor minus file factor” in the first run, then a retry applied the same paydown amount again from the event queue.', fix: 'Make the factor a dated fact, unique on (security, effective month), and derive the paydown from two consecutive factors. Reprocessing gives the same rows. Reconcile current face to the custodian each cycle.' },
    { title: 'Called bond stays on the books', symptom: 'Four days after a call date the portfolio still shows the position, accrues interest and counts it in duration. Cash is unexpectedly high.', cause: 'The issuer called the bond at 100. The notice arrived as free text; the reference-data team updated the maturity date but no corporate action was created.', fix: 'A call is a corporate action with an entitlement: position to zero, cash = face × call price + accrued to the call date. Add a control: any cash receipt that matches a bond’s face and has no event goes to an exception queue the same day.' },
    { title: 'Duration-neutral trade loses money', symptom: 'A desk hedged a mortgage position with Treasury futures so that total DV01 was zero. Rates fell 75 bp and the book lost money.', cause: 'The hedge matched the slope on day one only. As rates fell, prepayments sped up and the mortgages’ duration shortened, while the short futures position kept its full sensitivity.', fix: 'Report convexity and scenario P&amp;L (±50, ±100, ±200 bp) beside DV01, and rebalance the hedge as duration drifts. Alert when hedge ratio moves by more than a tolerance.' },
    { title: 'Settlement breaks after onboarding a new bond type', symptom: 'Trades in one set of floating-rate notes fail matching by small amounts, always the broker’s figure higher.', cause: 'The notes were set up as 30/360 from a template. Floaters usually accrue Actual/360, so over a full year the interest is 365/360 of the 30/360 figure.', fix: 'Correct the terms, rebook open trades. Add a setup rule: floating-rate + USD + 30/360 requires a second approval. Compare calculated accrued with the vendor’s accrued for every new bond before first trade.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A 3-year bond pays a 4% coupon once a year. The market yield is 5%. What does this print?', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        MathContext mc = MathContext.DECIMAL64;
        BigDecimal coupon = new BigDecimal("4"), face = new BigDecimal("100");
        BigDecimal growth = new BigDecimal("1.05");
        int years = 3;
        BigDecimal price = BigDecimal.ZERO, weighted = BigDecimal.ZERO;
        for (int t = 1; t <= years; t++) {
            BigDecimal cash = t == years ? coupon.add(face) : coupon;
            BigDecimal pv = cash.divide(growth.pow(t), mc);
            price = price.add(pv);
            weighted = weighted.add(pv.multiply(BigDecimal.valueOf(t)));
        }
        BigDecimal macaulay = weighted.divide(price, mc);
        BigDecimal modified = macaulay.divide(growth, mc);
        System.out.println("price=" + price.setScale(3, RoundingMode.HALF_UP)
                + " macaulay=" + macaulay.setScale(2, RoundingMode.HALF_UP)
                + " modified=" + modified.setScale(2, RoundingMode.HALF_UP));
    }
}`, options: ['price=102.775 macaulay=2.88 modified=2.75', 'price=97.277 macaulay=2.88 modified=2.75', 'price=97.277 macaulay=3.00 modified=2.86', 'price=100.000 macaulay=2.88 modified=2.75'], answer: 1, run: true, expect: 'price=97.277 macaulay=2.88 modified=2.75', explain: 'PV = 4/1.05 + 4/1.05² + 104/1.05³ = 3.810 + 3.628 + 89.839 = <b>97.277</b>. The coupon (4%) is below the market yield (5%), so the price is below par. Macaulay duration is the average time to the cash, weighted by present value: 2.88 years, a little under 3 because the coupons arrive earlier. Divide by 1.05 for modified duration 2.75: a 1-point rise costs about 2.75%.' },
    { kind: 'predict', q: 'Accrued interest on 10,000,000 face, 5% coupon paid 15 March and 15 September, settling 1 July. Same bond terms, two day counts. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Main {
    static int days30360(LocalDate s, LocalDate e) {
        int d1 = Math.min(s.getDayOfMonth(), 30);
        int d2 = (e.getDayOfMonth() == 31 && d1 == 30) ? 30 : e.getDayOfMonth();
        return 360 * (e.getYear() - s.getYear()) + 30 * (e.getMonthValue() - s.getMonthValue()) + d2 - d1;
    }
    public static void main(String[] a) {
        LocalDate last = LocalDate.of(2026, 3, 15), next = LocalDate.of(2026, 9, 15), settle = LocalDate.of(2026, 7, 1);
        BigDecimal face = new BigDecimal("10000000"), cpn = new BigDecimal("0.05");
        int d = days30360(last, settle);
        BigDecimal corp = face.multiply(cpn).multiply(BigDecimal.valueOf(d))
                .divide(BigDecimal.valueOf(360), 2, RoundingMode.HALF_UP);
        long acc = ChronoUnit.DAYS.between(last, settle), period = ChronoUnit.DAYS.between(last, next);
        BigDecimal tsy = face.multiply(cpn).multiply(BigDecimal.valueOf(acc))
                .divide(BigDecimal.valueOf(2 * period), 2, RoundingMode.HALF_UP);
        System.out.println(d + "d " + corp + " | " + acc + "/" + period + " " + tsy);
    }
}`, options: ['108d 150000.00 | 108/184 146739.13', '106d 147222.22 | 108/184 146739.13', '106d 147222.22 | 106/180 147222.22', '107d 148611.11 | 108/184 146739.13'], answer: 1, run: true, expect: '106d 147222.22 | 108/184 146739.13', explain: '30/360 pretends every month has 30 days: 15 March to 1 July = 3 × 30 + 16 = <b>106</b> days, so 500,000 × 106/360. Act/Act (the US Treasury convention) uses real days inside the coupon period: 108 of 184, applied to the 250,000 half-year coupon. The difference is 483.09 on one trade, enough to fail a tight matching tolerance.' },
    { kind: 'predict', q: 'A mortgage pool position has 1,000,000 original face and a 5.5% coupon. The factor moves from 0.6235 to 0.6180. How much interest and principal arrive, and what is the new current face?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal orig = new BigDecimal("1000000"), coupon = new BigDecimal("0.055");
        BigDecimal prev = new BigDecimal("0.6235"), now = new BigDecimal("0.6180");
        BigDecimal interest = orig.multiply(prev).multiply(coupon).divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
        BigDecimal principal = orig.multiply(prev.subtract(now)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal face = orig.multiply(now).setScale(2, RoundingMode.HALF_UP);
        System.out.println("int=" + interest + " prin=" + principal + " face=" + face);
    }
}`, options: ['int=2832.50 prin=5500.00 face=618000.00', 'int=4583.33 prin=5500.00 face=994500.00', 'int=2857.71 prin=5500.00 face=618000.00', 'int=2857.71 prin=618000.00 face=5500.00'], answer: 2, run: true, expect: 'int=2857.71 prin=5500.00 face=618000.00', explain: 'Interest is earned on the balance <b>before</b> this month’s principal: 623,500 × 5.5% / 12 = 2,857.71. Principal returned = 1,000,000 × (0.6235 − 0.6180) = 5,500. The position’s original face never changes; only the factor does. Using the new factor for interest (2,832.50) is a common bug.' },
    { kind: 'concept', q: 'A bond has a modified duration of 6.5 and a market value of $20,000,000. Yields rise by 25 basis points. Roughly what happens?', options: ['It loses about $325,000', 'It gains about $325,000', 'It loses about $1,300,000', 'It loses about $32,500'], answer: 0, explain: '6.5 × 0.25% = 1.625% of 20,000,000 = <b>$325,000 loss</b>. Equivalently DV01 = 20,000,000 × 6.5 × 0.0001 = $13,000 per basis point, times 25. A 1-point move would be about $1.3m.' },
    { kind: 'concept', q: 'A 10-year corporate bond falls in price today while the 10-year Treasury yield did not move. What changed?', options: ['The coupon was reset', 'Accrued interest was paid', 'Its duration became zero', 'Its spread widened: the market wants more pay for credit or liquidity risk'], answer: 3, explain: 'Yield = government yield + spread. If the government part is unchanged, the spread moved. The loss is about <b>spread duration</b> × the change. This split is why bond attribution separates rate moves from spread moves.' },
    { kind: 'concept', q: 'Why do callable bonds bought above par need a yield-to-worst figure?', options: ['Because the coupon may rise', 'Because the issuer will tend to repay early when that is cheap for it, returning only the call price', 'Because regulators ban YTM', 'Because they have no maturity'], answer: 1, explain: 'If rates fell and the bond trades at 104, the issuer can refinance at a lower rate and repay at 100. The investor loses the four-point premium over a short period. For the 5% bond at 104: 4.11% to maturity in five years, but <b>2.93%</b> if called in two.' },
    { kind: 'concept', q: 'A trader asks five dealers for a quote on an RFQ platform. Which record matters most for best execution later?', options: ['Only the winning price', 'The bond’s coupon and rating', 'All responses, declines and times, plus the evaluated price and recent TRACE prints at that moment', 'The dealer’s share of last year’s volume'], answer: 2, explain: 'With no central order book there is no official best price to compare with. The evidence is the competition itself (who was asked, who answered, at what price, when) and independent reference points. Store the full RFQ event history, not just the trade.' },
    { kind: 'concept', q: 'A TIPS (US inflation-linked bond) was issued with 1,000 face. At maturity the index ratio is 0.97 after deflation. What principal is repaid?', options: ['1,000', '970', '1,030', '0'], answer: 0, explain: 'The Treasury repays the <b>greater</b> of the inflation-adjusted principal and the original principal, so 1,000. Coupons, however, are paid on the adjusted principal, so they can shrink with deflation. The index ratio is a dated reference-data series, like a mortgage factor that can go up.' }
  ],
  interview: [
    { q: 'Explain to a developer what a bond is and why its price moves.', a: '<p>A bond is a schedule of promised payments: coupons on fixed dates and face at maturity. Its price is the present value of those payments at the yield investors demand today. The payments are fixed, so if required yields rise, the same payments are worth less now, and the price falls.</p><p>Example: five years, 5% coupon paid twice a year. At a 5% yield it is worth 100. At 6% it is worth <b>95.73</b>. At 4%, about 104.49.</p>', fu: 'What happens to the price as maturity approaches, if yields stay the same? It moves toward 100 (“pull to par”), whether it started above or below.', lvl: 'core' },
    { q: 'Clean price, dirty price, accrued interest: walk me through a trade.', a: '<p>The quote is clean so that it does not jump every coupon date. On settlement the buyer compensates the seller for interest earned since the last coupon. 5,000,000 face at 95.74 with 106 days of 30/360 accrual at 5%: principal 4,787,000.00 + accrued 5,000,000 × 0.05 × 106/360 = 73,611.11, total 4,860,611.11. The buyer then receives the full next coupon, so the net effect is that each side earned interest for the days it held the bond.</p>', fu: 'In the books, the bought accrued is not a gain or a cost: it is a receivable that the first coupon pays back.', lvl: 'core' },
    { q: 'Current yield, YTM, yield to call, yield to worst?', a: '<ul><li><b>Current yield</b>: coupon ÷ price. 5 / 104 = 4.81%.</li><li><b>YTM</b>: the internal rate of return if held to maturity and paid in full. 4.11% for that 5-year bond.</li><li><b>Yield to call</b>: the same maths with the call date and call price as the end. 2.93% if called at 100 in two years.</li><li><b>YTW</b>: the minimum over all of these. 2.93%.</li></ul><p>YTM has no closed formula for a coupon bond, so systems solve it numerically (Newton or bisection). It also assumes coupons are reinvested at the same yield and that nobody defaults.</p>', lvl: 'core' },
    { q: 'What are duration, modified duration and DV01?', a: '<p><b>Macaulay duration</b> is the present-value-weighted average time to the payments, in years. <b>Modified duration</b> = Macaulay ÷ (1 + y/m) and gives the approximate percentage price change per 1.00 (100 percentage points) of yield, so per 1 point it is that many percent. <b>DV01</b> turns it into money per basis point: value × modified duration × 0.0001.</p><p>For the 5-year 5% bond at a 6% yield: Macaulay 4.47 years, modified 4.34, DV01 $415.63 per $1,000,000 face. A portfolio’s DV01 is the sum of its bonds’ DV01s, which is why hedging is done in that unit.</p>', fu: 'Longer maturity raises duration, a higher coupon lowers it, a higher yield lowers it. A zero-coupon bond’s Macaulay duration equals its maturity.', lvl: 'core' },
    { q: 'What does convexity add, and when is it negative?', a: '<p>The price-yield line is curved. For a plain bond the curve helps the holder: losses are smaller and gains larger than duration predicts. With convexity 22.30, a +100 bp move on the bond above: duration alone −4.341%, plus ½ × 22.30 × 0.0001 = +0.112%, net −4.230%. True: −4.232%.</p><p>It turns <b>negative</b> when the borrower holds an option to repay early: callable bonds near their call price and mortgage pools. When yields fall, repayments speed up and the price stops rising.</p>', lvl: 'deep' },
    { q: 'What is the yield curve and what is a spread? Explain OAS simply.', a: '<p>The <b>yield curve</b> plots government yields by maturity. It normally slopes up, and it moves in shapes: parallel shifts, steepening, flattening. Risk systems therefore measure <b>key-rate durations</b>, sensitivity to each point of the curve, not only one total.</p><p>A <b>G-spread</b> is a bond’s yield minus the interpolated government yield at the same maturity. If 4- and 5-year Treasuries yield 4.10% and 4.20%, the 4.5-year point is 4.15%; a 4.5-year corporate at 5.65% has a G-spread of 150 bp.</p><p><b>OAS</b> (option-adjusted spread) answers: how much extra yield is left after subtracting what the issuer’s right to repay early is worth? A model generates many interest-rate paths, works out cash flows on each, and finds the constant spread that makes the average present value equal the market price. It lets you compare a callable bond with a plain one fairly. It is model output: store the model and assumption version with it.</p>', lvl: 'deep' },
    { q: 'What do credit ratings do in an asset manager’s systems?', a: '<p>A rating is an agency’s opinion on the chance of getting paid: AAA down to D (Moody’s: Aaa to C). BBB− / Baa3 and above is <b>investment grade</b>. Ratings feed mandate limits, index membership, risk weights and reports. <b>Migration</b> is the movement between ratings. A company cut from BBB− to BB+ is a <b>fallen angel</b>: investment-grade index funds and mandates that forbid high yield may have to sell at about the same time, often within a grace period written into the guideline.</p><p>System view: ratings are bitemporal reference data, by agency, by issuer and by issue, with outlook and watch status, and every change is an event that re-runs compliance.</p>', lvl: 'core' },
    { q: 'Compare the main bond types and what each needs in the data model.', a: '<ul><li><b>Fixed-rate</b>: coupon, frequency, day count, dates.</li><li><b>Callable</b>: a schedule of (date, price) plus notice period. Drives YTW and OAS.</li><li><b>Floating-rate</b>: reference rate (SOFR in USD), margin, reset and payment dates, cap or floor. Price sensitivity to rates is small because the coupon resets; sensitivity to spread is not.</li><li><b>Inflation-linked</b>: daily index ratio on principal.</li><li><b>Mortgage-backed (MBS) and other pools</b>: original face, monthly factor, weighted average coupon and maturity, prepayment assumptions, payment delay.</li><li><b>Municipal</b>: issued by US states and local bodies; interest is generally exempt from US federal income tax, which makes the <b>taxable-equivalent yield</b> = yield ÷ (1 − tax rate) the fair comparison. 3.5% tax-free equals 5.0% taxable at a 30% rate. Many small issues, many calls, thin trading.</li></ul>', lvl: 'core' },
    { q: 'How does bond trading differ from equity trading for an engineer?', a: '<p>There are far more bonds than stocks, most do not trade daily, and most trading is dealer-to-client rather than on an exchange. The core workflow is an <b>RFQ</b>: request → quotes with short expiry → accept → confirm. Portfolio trades (one price for a whole basket) and all-to-all platforms, where investors also trade with each other, have grown.</p><p>So the state machine has quote expiry, partial responses and “traded away” outcomes; the market data problem is assembling a fair price from sparse trades, axes (what dealers want to buy or sell) and curves; and the order size is face amount with minimum denominations and increments, not shares.</p>', fu: 'What about US Treasuries? They trade in a deep dealer and electronic market. The SEC’s rule sending many Treasury trades to central clearing has phased dates: 31 December 2026 for eligible cash trades and 30 June 2027 for eligible repo, as published when this page was written.', lvl: 'deep' },
    { q: 'What is TRACE and how is it used?', a: '<p>TRACE is FINRA’s trade reporting system for US corporate, agency, mortgage and Treasury securities. Member dealers report as soon as practicable and within an outer limit, <b>15 minutes</b> for corporate bonds. An approved plan to cut that to one minute was rescinded in September 2025. FINRA publishes prices, with large sizes shown as capped. Municipal bonds report to the MSRB instead, published on its EMMA site.</p><p>Buy-side uses: checking a dealer’s quote, transaction-cost analysis, feeding evaluated-price models, and challenging a stale price. An asset manager that is not a FINRA member normally does not report, its dealer does.</p>', lvl: 'deep' },
    { q: 'What is evaluated pricing and how do you control it?', a: '<p>A vendor collects trades, dealer quotes and curves, groups similar bonds and infers a price for each bond every day (the older name is <b>matrix pricing</b>). In fair-value terms this is normally Level 2: observable inputs, but not a quoted price for that exact bond.</p><p>Controls: compare with a second vendor; compare with TRACE prints and own trades; flag unchanged prices when the curve moved; check price change against duration × yield change; run a documented <b>price challenge</b>. A Python agent can assemble the challenge file (recent trades, comparable bonds, the expected move) and draft it, but a pricing analyst decides and the original vendor price is never overwritten.</p>', lvl: 'deep' },
    { q: 'What is a bond ladder and why do clients like it?', a: '<p>A portfolio split evenly over maturities, say 200,000 in each of years 1 to 5. Every year one rung matures and is reinvested at the far end. Income is predictable, some cash is always near, and rate risk is averaged: if rates rise, maturing money is reinvested higher; if they fall, the longer rungs keep their old yields. In software it is a rule-based <a href="am-portfolio-construction.html">model portfolio</a> with maturity buckets instead of weights, plus bond substitution, because the exact bond is rarely available.</p>', lvl: 'core' },
    { q: 'What happens in systems when an issuer defaults?', a: '<p>Trading goes “flat” (no accrued), accrual stops, accrued income may be written off, the price drops toward expected <b>recovery</b> (what creditors will get back), and the position may last for years as a claim. In a restructuring one identifier turns into others: new bonds, shares, cash, sometimes a litigation claim, with cost basis split between them. That is a complex voluntary corporate action with elections and documents. The model needs issuer-level default status, seniority and a link from old to new instruments.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>The maths is standard and was recomputed for this page. For the date-sensitive points (checked December 2026) I read <b>search extracts, not the full documents</b>, so open them before relying on a detail:</p><ul><li><a href="https://www.sec.gov/files/rules/sro/finra/2025/34-103986.pdf" target="_blank" rel="noopener">SEC order 34-103986 (September 2025)</a> and <a href="https://www.finra.org/rules-guidance/notices/25-17" target="_blank" rel="noopener">FINRA Regulatory Notice 25-17</a>: TRACE 15-minute outer limit kept.</li><li><a href="https://www.sec.gov/securities-topics/treasury-clearing-implementation" target="_blank" rel="noopener">SEC Treasury clearing implementation page</a>: clearing dates.</li><li><a href="https://treasurydirect.gov/marketable-securities/tips" target="_blank" rel="noopener">TreasuryDirect: TIPS</a>: index ratio and maturity floor.</li><li><a href="https://en.wikipedia.org/wiki/Pool_factor" target="_blank" rel="noopener">Pool factor definition</a>.</li></ul><p>Day counts, rating scales and settlement conventions are long-standing market practice; the bond’s own offering document always wins.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Pricing, yield and risk (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Day count is data on the bond, behaviour in one place. */
sealed interface DayCount {
    BigDecimal accruedPer100(BigDecimal annualCoupon, int freq, LocalDate lastCpn, LocalDate nextCpn, LocalDate settle);

    record Thirty360() implements DayCount {
        public BigDecimal accruedPer100(BigDecimal c, int f, LocalDate last, LocalDate next, LocalDate s) {
            int d1 = Math.min(last.getDayOfMonth(), 30);
            int d2 = s.getDayOfMonth() == 31 && d1 == 30 ? 30 : s.getDayOfMonth();
            int days = 360 * (s.getYear() - last.getYear()) + 30 * (s.getMonthValue() - last.getMonthValue()) + d2 - d1;
            return c.multiply(BigDecimal.valueOf(days)).divide(BigDecimal.valueOf(360), 10, RoundingMode.HALF_UP);
        }
    }
    record ActAct() implements DayCount {   // US Treasury notes and bonds
        public BigDecimal accruedPer100(BigDecimal c, int f, LocalDate last, LocalDate next, LocalDate s) {
            long days = ChronoUnit.DAYS.between(last, s), period = ChronoUnit.DAYS.between(last, next);
            return c.multiply(BigDecimal.valueOf(days)).divide(BigDecimal.valueOf(f * period), 10, RoundingMode.HALF_UP);
        }
    }
    record Act360() implements DayCount {   // floaters, money market
        public BigDecimal accruedPer100(BigDecimal c, int f, LocalDate last, LocalDate next, LocalDate s) {
            return c.multiply(BigDecimal.valueOf(ChronoUnit.DAYS.between(last, s)))
                    .divide(BigDecimal.valueOf(360), 10, RoundingMode.HALF_UP);
        }
    }
}

record Risk(BigDecimal price, BigDecimal modifiedDuration, BigDecimal convexity) {
    BigDecimal dv01(BigDecimal marketValue) {
        return marketValue.multiply(modifiedDuration).multiply(new BigDecimal("0.0001"));
    }
}
record Redemption(int periods, BigDecimal price) {}      // maturity, or one call date

final class BondMath {
    static final MathContext MC = MathContext.DECIMAL64;

    /** On a coupon date. yield is annual, compounded freq times a year. Coupon and prices per 100 face. */
    static Risk risk(BigDecimal coupon, BigDecimal yield, int freq, Redemption r) {
        BigDecimal m = BigDecimal.valueOf(freq), cpn = coupon.divide(m, MC);
        BigDecimal g = BigDecimal.ONE.add(yield.divide(m, MC));
        BigDecimal p = BigDecimal.ZERO, w = BigDecimal.ZERO, cx = BigDecimal.ZERO;
        for (int k = 1; k <= r.periods(); k++) {
            BigDecimal cash = k == r.periods() ? cpn.add(r.price()) : cpn;
            BigDecimal pv = cash.divide(g.pow(k), MC);
            p = p.add(pv);
            w = w.add(pv.multiply(BigDecimal.valueOf(k)));
            cx = cx.add(pv.multiply(BigDecimal.valueOf((long) k * (k + 1))));
        }
        BigDecimal mod = w.divide(p, MC).divide(m, MC).divide(g, MC);
        BigDecimal conv = cx.divide(p, MC).divide(g.pow(2), MC).divide(m.pow(2), MC);
        return new Risk(p, mod, conv);
    }

    /** Price falls as yield rises, so bisection always converges. */
    static BigDecimal yield(BigDecimal price, BigDecimal coupon, int freq, Redemption r) {
        BigDecimal lo = new BigDecimal("-0.50"), hi = new BigDecimal("1.00"), two = BigDecimal.valueOf(2);
        for (int i = 0; i < 60; i++) {
            BigDecimal mid = lo.add(hi).divide(two, MC);
            if (risk(coupon, mid, freq, r).price().compareTo(price) > 0) lo = mid; else hi = mid;
        }
        return lo.add(hi).divide(two, MC);
    }

    /** Yield to worst: the minimum over maturity and every call date. */
    static BigDecimal yieldToWorst(BigDecimal price, BigDecimal coupon, int freq, List<Redemption> all) {
        return all.stream().map(r -> BondMath.yield(price, coupon, freq, r)).min(BigDecimal::compareTo).orElseThrow();
    }
}`, note: 'With coupon 5, yield 0.06, 10 half-years: price 95.7349, duration 4.3414, convexity 22.3047. Between coupon dates the exponents become fractional and the result is the dirty price.' },
    { title: 'Bond terms, factors and paydowns (Postgres)', lang: 'sql', code: `CREATE TABLE bond (
  security_id  bigint PRIMARY KEY,
  isin         char(12) NOT NULL UNIQUE,
  issuer_lei   char(20) NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('FIXED','FLOAT','LINKER','POOL','ZERO')),
  currency     char(3) NOT NULL,
  coupon_pct   numeric(9,6),                   -- null for ZERO
  freq         smallint CHECK (freq IN (1,2,4,12)),
  day_count    text NOT NULL CHECK (day_count IN ('30/360','ACT/ACT','ACT/360','ACT/365')),
  dated_date   date NOT NULL,
  maturity     date NOT NULL,
  min_denom    numeric(18,2) NOT NULL,
  status       text NOT NULL DEFAULT 'PERFORMING' CHECK (status IN ('PERFORMING','NON_ACCRUAL','DEFAULTED','CALLED','MATURED'))
);
CREATE TABLE call_schedule (
  security_id bigint REFERENCES bond, call_date date, call_price numeric(9,4) NOT NULL,
  PRIMARY KEY (security_id, call_date)
);
CREATE TABLE rating (                          -- per agency, never overwritten
  security_id bigint REFERENCES bond, agency text, rating text NOT NULL,
  valid_from date, recorded_at timestamptz DEFAULT now(),
  PRIMARY KEY (security_id, agency, valid_from, recorded_at)
);
CREATE TABLE pool_factor (                     -- one fact per month: reruns are harmless
  security_id bigint REFERENCES bond, effective_month date,
  factor numeric(12,10) NOT NULL CHECK (factor BETWEEN 0 AND 1),
  source_file text NOT NULL,
  PRIMARY KEY (security_id, effective_month)
);

INSERT INTO pool_factor VALUES (42, '2026-12-01', 0.6180, 'factors_20261207.csv')
ON CONFLICT (security_id, effective_month) DO UPDATE
   SET factor = excluded.factor, source_file = excluded.source_file
 WHERE pool_factor.factor <> excluded.factor;  -- a resend changes nothing, a correction is visible

-- Expected interest and principal per position, compared with the custodian's cash.
WITH f AS (
  SELECT security_id, effective_month, factor,
         lag(factor) OVER (PARTITION BY security_id ORDER BY effective_month) AS prev_factor
  FROM pool_factor
), expected AS (
  SELECT p.portfolio_id, f.security_id, f.effective_month,
         round(p.original_face * f.prev_factor * b.coupon_pct / 100 / 12, 2) AS interest,
         round(p.original_face * (f.prev_factor - f.factor), 2)              AS principal
  FROM f JOIN bond b USING (security_id)
         JOIN position_original_face p
           ON p.security_id = f.security_id AND p.as_of = f.effective_month
  WHERE f.prev_factor IS NOT NULL
)
SELECT e.*, c.interest AS cust_interest, c.principal AS cust_principal
FROM expected e
LEFT JOIN custodian_paydown c USING (portfolio_id, security_id, effective_month)
WHERE c.security_id IS NULL
   OR abs(e.interest - c.interest) > 0.05
   OR abs(e.principal - c.principal) > 0.05;`, note: 'The paydown is derived from two consecutive factors, so there is no “apply paydown” event that could run twice.' }
  ]
});
