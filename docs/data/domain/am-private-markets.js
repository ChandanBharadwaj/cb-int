IA.register({
  track: 'domain',
  slug: 'am-private-markets',
  title: 'Private markets & alternatives',
  tagline: 'Private funds invest in things with no daily price: whole companies, private loans, buildings, toll roads. The investor <b>promises</b> money, the manager <b>calls</b> it when needed, and years later cash comes back through a contract called the <b>waterfall</b>. Every assumption in a daily-priced fund system is wrong here.',
  tldr: {
    problem: 'A listed-fund platform expects a price every night, money invested on day one, and a holding that is a number of shares. A private fund gives you a promise to pay, cash calls on ten days’ notice, a value that arrives weeks after quarter-end in a PDF, and a return that depends on when the cash moved. And the manager’s share is decided by a multi-step contract, not a flat fee.',
    model: '<b>Commitment</b> → <b>capital calls</b> → investments → <b>distributions</b> → wind-up. At any date: called + unfunded = commitment (adjusted for recallable amounts). Value is judged by <b>multiples</b> (DPI for cash back, RVPI for value left, TVPI for both) and <b>IRR</b> for speed. Profits run down a <b>waterfall</b>: return capital, preferred return, manager’s catch-up, then a split such as 80/20.',
    hook: '<b>IRR rewards speed, multiples reward size.</b> Doubling money in five years is 14.9% a year; 1.5× in two years is 22.5%. The second has the better IRR and the smaller profit. Always ask for both, and for DPI, because you cannot spend unrealised value.',
    facts: [
      { v: 'TVPI = DPI + RVPI', l: 'total value to paid-in = cash distributed plus remaining value, each divided by capital paid in' },
      { v: '2 and 20, 8% hurdle', l: 'the textbook terms: 2% yearly management fee, 20% carried interest above an 8% preferred return. Real terms vary by fund' },
      { v: '5% to 25%', l: 'of outstanding shares: the size of each periodic repurchase offer by a US interval fund (SEC rule 23c-3)' }
    ]
  },
  intro: {
    what: '<b>Alternatives</b> are investments outside listed stocks, bonds and cash. <b>Private equity (PE)</b> buys whole companies, often with borrowed money, improves and sells them. <b>Venture capital (VC)</b> buys minority stakes in young companies: many fail, a few pay for everything. <b>Private credit</b> lends directly to companies. <b>Real estate</b> and <b>infrastructure</b> own physical assets with long income. <b>Hedge funds</b> mostly trade liquid markets with fewer limits (short selling, leverage) and different fee and exit terms. Most private funds are partnerships: the manager is the <b>general partner (GP)</b>, investors are <b>limited partners (LPs)</b>, who can lose what they put in but do not run the fund. A classic fund is <b>closed-end</b>: raised once, invests for about five years, winds up after ten or more.',
    analogy: { icon: '🏗️', title: 'Funding a building project with friends', text: 'Ten friends each promise 100 to a builder. He does not take the money at once; he asks for 25 when the land is bought and 30 when walls go up. For the first years you have only paid out, and the half-finished building is worth less than you spent. Later flats are sold and money returns. The agreement says: first you get your money back, then 8% a year for waiting, then the builder takes his bonus. That is commitment, capital call, J-curve and waterfall.' },
    steps: [
      { t: 'Commit', d: 'The LP signs a subscription agreement for, say, 100. No cash moves yet. The 100 is an <b>unfunded commitment</b>, a legal obligation that must be planned for.' },
      { t: 'Receive a capital call', d: 'The GP sends a notice, typically around ten business days before the due date: amount, purpose (deal, fees), bank details. Missing it is a default with heavy penalties.', code: 'commitment 100 | called 25 → unfunded 75' },
      { t: 'Invest and wait', d: 'Fees are charged from the start while investments are held near cost. The early value is below paid-in capital: the bottom of the <b>J-curve</b>.' },
      { t: 'Value quarterly', d: 'The GP estimates fair value of each holding and sends a capital account statement weeks after quarter-end. In between, the LP rolls the last value forward.', code: 'estimate = last NAV + calls − distributions\n         = 82 + 5 − 12 = 75' },
      { t: 'Receive distributions', d: 'When a company is sold the fund pays out. Each notice splits the amount into return of capital, gain and income, and says whether any of it is <b>recallable</b> (may be called again).' },
      { t: 'Run the waterfall', d: 'The partnership agreement decides how each payment is shared between LPs and GP.', code: 'contributed 100, 4 years, 8% hurdle, proceeds 200\n1 capital      100.00 → LP\n2 preferred     36.05 → LP\n3 catch-up       9.01 → GP\n4 80/20 split   54.94 → LP 43.95 / GP 10.99' },
      { t: 'Report performance', d: 'DPI, RVPI, TVPI and net IRR since inception, usually compared with funds of the same start year (<b>vintage</b>).' },
      { t: 'Exit or wind up', d: 'The fund ends, is extended, or the LP sells its interest in the <b>secondary market</b>. If the GP was overpaid earlier, a <b>clawback</b> returns the excess.' }
    ],
    widget: 'am-private-markets-intro',
    terms: [
      ['GP / LP', 'General partner: the manager, who controls the fund. Limited partner: the investor, liable only up to its commitment.'],
      ['Commitment', 'The maximum the LP has promised to pay in.'],
      ['Capital call (drawdown)', 'A formal request to pay part of the commitment by a date.'],
      ['Unfunded commitment', 'Promised but not yet called, plus recallable distributions.'],
      ['Preferred return (hurdle)', 'The yearly return LPs must earn before the GP shares profit, often 8% compounded.'],
      ['Catch-up', 'The step where the GP takes most or all cash until it holds its agreed share of total profit.'],
      ['Carried interest (carry)', 'The GP’s share of profit, commonly 20%.'],
      ['Clawback', 'The GP’s duty to repay carry if, over the whole fund, it received too much.'],
      ['DPI / RVPI / TVPI', 'Distributed, residual and total value, each divided by paid-in capital.'],
      ['Vintage year', 'The year a fund starts investing. The fair peer group for comparison.'],
      ['High-water mark', 'Hedge funds: no performance fee until the value passes its previous fee-paying peak.'],
      ['Gate / side pocket', 'Gate: a cap on redemptions per period. Side pocket: illiquid assets split off and paid out only when sold.']
    ]
  },
  visual: {
    title: 'Distribution waterfall calculator',
    caption: 'LPs paid in 100. Set the sale proceeds, the years held and the terms. Money fills the tiers from top to bottom; a tier gets nothing until the one above is full. Compare no catch-up with a full catch-up, then lower the proceeds until the GP earns nothing.'
  },
  gotchas: [
    { trap: 'Treating the commitment as invested money', why: 'With 100 committed and 25 called, exposure to the assets is about 25 and the liability is 75. Reports that show only the 25 hide a cash obligation; reports that show 100 as assets overstate wealth.', fix: 'Store commitment, called, recallable and NAV separately. Plan liquidity with a pacing model that forecasts calls and distributions, and stress it: in a downturn distributions stop but calls may continue.' },
    { trap: 'Comparing funds by IRR only', why: 'IRR depends on timing. A <b>subscription line</b> (bank loan secured on commitments) lets the GP buy first and call capital later. Pay 100 now, receive 200 in five years: 14.9%, 2.00×. If the line delays the call by one year and costs 6: pay 106 at year 1, receive 200: <b>17.2%</b>, but only 1.89×. The IRR rose while the investor earned less.', fix: 'Show IRR with and without the line, plus TVPI and DPI. The industry body ILPA’s newer performance template asks for figures with and without fund-level borrowing.' },
    { trap: 'Reading a high TVPI as money made', why: 'TVPI includes the GP’s own estimate of unsold assets. In year 5 of the example fund, 90 is paid in, 50 has come back and 82 is estimated: TVPI 1.47, but DPI only <b>0.56</b>.', fix: 'Always split TVPI into DPI and RVPI. The older the fund, the more weight on DPI.' },
    { trap: 'Mixing up the hurdle types', why: 'With a <b>catch-up</b> the GP ends with 20% of all profit once the fund does well. With a <b>hard hurdle</b> and no catch-up it gets 20% only of the profit above the hurdle. On proceeds of 200 over four years that is 20.00 against 12.79.', fix: 'Model the waterfall as ordered tiers from the partnership agreement, with compounding rule, day count and base (contributed or invested capital, with or without fees) as explicit parameters.' },
    { trap: 'Deal-by-deal carry without looking at the whole fund', why: 'American waterfall: deal A costs 50, sells for 100, the GP takes 20% of 50 = 10. Deal B costs 50 and returns 20, a loss of 30. Whole-fund profit is 20, so fair carry is 4. The GP is overpaid by <b>6</b> (hurdle ignored for simplicity).', fix: 'Clawback clause, escrow of part of the carry, or a European (whole-fund) waterfall that pays carry only after all contributed capital and the preferred return are back.' },
    { trap: 'Using the latest NAV as today’s value', why: 'The figure for 30 September may arrive in mid-November and stay in use until February. In a falling market private assets look stable next to listed ones only because nobody has re-measured them. This also makes volatility and correlation look too low.', fix: 'Store the valuation date and the received date. Show an “as of” label, roll forward with flows, and allow a flagged estimate. Expect prior quarters to be restated.' },
    { trap: 'Assuming “semi-liquid” means liquid', why: 'Interval and tender-offer funds repurchase a limited slice. If a fund offers 5% and holders ask for 8%, each request is filled at 5/8 = <b>62.5%</b> and the rest must wait. Interval-fund offers are mandatory on schedule; a tender-offer fund’s board may decide not to make one.', fix: 'Model a redemption request as a state machine with partial fills and carry-over rules. Tell the client the filled amount and the next window, never “your sale is complete”.' },
    { trap: 'Changing bank details because an email says so', why: 'Capital calls are large, urgent, sent as PDFs and expected. That makes them an ideal target for payment fraud.', fix: 'Hold verified payment instructions per fund. Any change needs a call-back to a known number and a second approver. No automated reader, human or AI, may update them from the document itself.' }
  ],
  scenarios: [
    { title: 'Capital call missed', symptom: 'A notice for $4.2m is found three days after the due date. The GP charges default interest and warns of further remedies.', cause: 'The notice went to a former employee’s mailbox. The tracking spreadsheet had no expectation of a call, so nothing looked late.', fix: 'One monitored intake address and portal poller; a register of every notice with received time, due date and owner; alerts at T−5 and T−2 business days; a forecast so that an unusual silence is visible too.' },
    { title: 'IRR jumps from 11% to 19% after a data load', symptom: 'Reported since-inception IRR for one fund rises sharply in one quarter, multiples hardly change.', cause: 'A distribution and its recallable part were loaded as two distributions, and an early call was dated by its due date in one feed and by the notice date in another.', fix: 'Deduplicate on (fund, notice number, version). Use one date rule (cash value date). Add a control: recompute cumulative called and distributed amounts and match them to the GP’s capital account statement each quarter.' },
    { title: 'Overpaid carry', symptom: 'At wind-up the fund’s lawyers calculate that the GP received $6m too much.', cause: 'Early winners paid carry deal by deal; later losses were never netted back because each deal’s waterfall was run in its own spreadsheet.', fix: 'Compute the whole-fund test at every distribution and report the contingent clawback as a liability each quarter. Version the waterfall terms and keep the inputs of each run.' },
    { title: 'Redemption wave at a semi-liquid credit fund', symptom: 'Requests reach 11% of shares in a quarter where the offer is 5%. The app shows “pending” and call volumes triple.', cause: 'The product was presented like a normal mutual fund. The order service had only the states placed, filled, rejected.', fix: 'Add accepted, prorated, carried over and expired states; compute the pro-rata factor (5/11 = 45.5%) as an auditable event; show the liquidity terms before the purchase, not after the request.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'LPs contributed 100. After four years the fund sells everything for 200. Terms: 8% compounded preferred return, 100% catch-up, 20% carry, whole-fund waterfall. What prints?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal r(BigDecimal x) { return x.setScale(2, RoundingMode.HALF_UP); }
    public static void main(String[] a) {
        BigDecimal contributed = new BigDecimal("100"), cash = new BigDecimal("200"), carry = new BigDecimal("0.20");
        BigDecimal capital = cash.min(contributed);
        cash = cash.subtract(capital);
        BigDecimal pref = cash.min(contributed.multiply(new BigDecimal("1.08").pow(4).subtract(BigDecimal.ONE)));
        cash = cash.subtract(pref);
        // GP takes everything until it holds 20% of (pref + catch-up): pref * 0.20 / 0.80
        BigDecimal catchUp = cash.min(pref.multiply(carry).divide(BigDecimal.ONE.subtract(carry), 10, RoundingMode.HALF_UP));
        cash = cash.subtract(catchUp);
        BigDecimal gpSplit = cash.multiply(carry);
        BigDecimal gp = catchUp.add(gpSplit), lp = capital.add(pref).add(cash.subtract(gpSplit));
        System.out.println("pref=" + r(pref) + " catchUp=" + r(catchUp) + " LP=" + r(lp) + " GP=" + r(gp));
    }
}`, options: ['pref=32.00 catchUp=8.00 LP=180.00 GP=20.00', 'pref=36.05 catchUp=9.01 LP=180.00 GP=20.00', 'pref=36.05 catchUp=0.00 LP=187.21 GP=12.79', 'pref=36.05 catchUp=9.01 LP=160.00 GP=40.00'], answer: 1, run: true, expect: 'pref=36.05 catchUp=9.01 LP=180.00 GP=20.00', explain: 'Preferred return: 100 × (1.08⁴ − 1) = <b>36.05</b>. Catch-up: 36.05 × 0.2 / 0.8 = <b>9.01</b>, after which the GP has 20% of the 45.06 paid as profit so far. The remaining 54.94 splits 80/20. The GP ends with exactly 20% of the 100 profit = <b>20.00</b>. The third option is the result without a catch-up.' },
    { kind: 'predict', q: 'A hedge fund charges a 20% performance fee with a high-water mark, tested yearly. Gross NAV per unit starts at 100 and moves +20, −12, +18. What fees are taken?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal nav = new BigDecimal("100"), mark = nav, rate = new BigDecimal("0.20");
        StringBuilder out = new StringBuilder();
        for (String move : new String[] {"20", "-12", "18"}) {
            nav = nav.add(new BigDecimal(move));
            BigDecimal gain = nav.subtract(mark).max(BigDecimal.ZERO);
            BigDecimal fee = gain.multiply(rate).setScale(2, RoundingMode.HALF_UP);
            nav = nav.subtract(fee);
            mark = mark.max(nav);
            out.append(fee).append(" ");
        }
        System.out.println(out + "nav=" + nav.setScale(2) + " mark=" + mark.setScale(2));
    }
}`, options: ['4.00 0.00 3.60 nav=118.40 mark=118.40', '4.00 -2.40 3.60 nav=120.80 mark=120.80', '4.00 0.00 1.20 nav=120.80 mark=120.80', '4.00 0.00 0.40 nav=121.60 mark=121.60'], answer: 2, run: true, expect: '4.00 0.00 1.20 nav=120.80 mark=120.80', explain: 'Year 1: 120, gain 20, fee 4, mark <b>116</b>. Year 2: 104, below the mark, no fee (and no refund). Year 3: 122. Only the part above 116 is new profit: 6 × 20% = <b>1.20</b>. Without a mark the investor would pay 3.60 for recovering an earlier loss. In practice each investor has its own mark, depending on entry date.' },
    { kind: 'predict', q: 'Commitment 100, called 90, distributed 50 of which 6 is recallable, NAV 82. What are the unfunded amount and the multiples?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal x(BigDecimal n, BigDecimal d) { return n.divide(d, 2, RoundingMode.HALF_UP); }
    public static void main(String[] a) {
        BigDecimal commitment = new BigDecimal("100"), called = new BigDecimal("90");
        BigDecimal distributed = new BigDecimal("50"), recallable = new BigDecimal("6"), nav = new BigDecimal("82");
        BigDecimal unfunded = commitment.subtract(called).add(recallable);
        System.out.println("unfunded=" + unfunded + " DPI=" + x(distributed, called)
                + " RVPI=" + x(nav, called) + " TVPI=" + x(distributed.add(nav), called));
    }
}`, options: ['unfunded=10 DPI=0.56 RVPI=0.91 TVPI=1.47', 'unfunded=16 DPI=0.56 RVPI=0.91 TVPI=1.47', 'unfunded=16 DPI=0.50 RVPI=0.82 TVPI=1.32', 'unfunded=4 DPI=0.61 RVPI=0.91 TVPI=1.52'], answer: 1, run: true, expect: 'unfunded=16 DPI=0.56 RVPI=0.91 TVPI=1.47', explain: 'Recallable money can be asked for again, so it returns to the unfunded amount: 100 − 90 + 6 = <b>16</b>. Multiples divide by <b>paid-in</b> capital, not by the commitment: 50/90, 82/90, 132/90. Forgetting the 6 understates a real cash obligation.' },
    { kind: 'predict', q: 'Deal-by-deal carry of 20% with no hurdle: deal A cost 50 and sold for 100, deal B cost 50 and sold for 20. What clawback is owed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public class Main {
    record Deal(String name, BigDecimal cost, BigDecimal proceeds) {
        BigDecimal profit() { return proceeds.subtract(cost); }
    }
    public static void main(String[] a) {
        BigDecimal rate = new BigDecimal("0.20");
        List<Deal> deals = List.of(new Deal("A", new BigDecimal("50"), new BigDecimal("100")),
                                   new Deal("B", new BigDecimal("50"), new BigDecimal("20")));
        BigDecimal paid = BigDecimal.ZERO, fund = BigDecimal.ZERO;
        for (Deal d : deals) {
            paid = paid.add(d.profit().max(BigDecimal.ZERO).multiply(rate));
            fund = fund.add(d.profit());
        }
        BigDecimal due = fund.max(BigDecimal.ZERO).multiply(rate);
        System.out.println("paid=" + paid.setScale(2) + " due=" + due.setScale(2) + " clawback=" + paid.subtract(due).setScale(2));
    }
}`, options: ['paid=4.00 due=4.00 clawback=0.00', 'paid=10.00 due=10.00 clawback=0.00', 'paid=16.00 due=4.00 clawback=12.00', 'paid=10.00 due=4.00 clawback=6.00'], answer: 3, run: true, expect: 'paid=10.00 due=4.00 clawback=6.00', explain: 'The GP took 20% of A’s gain (10) and shared nothing of B’s loss. Over the fund, profit is 50 − 30 = 20 and fair carry is 4, so <b>6</b> is owed back. Real agreements usually limit the clawback to carry after tax and may hold part in escrow.' },
    { kind: 'concept', q: 'Fund X: 1.5× in two years. Fund Y: 2.0× in five years. Which statement is right?', options: ['X has the higher IRR (about 22.5% vs 14.9%); Y made more money per unit invested', 'Y has the higher IRR because 2.0 is more than 1.5', 'Both have the same IRR', 'IRR cannot be computed without a benchmark'], answer: 0, explain: '√1.5 − 1 = 22.5%; 2^(1/5) − 1 = 14.9%. IRR quietly assumes you could reinvest at the same rate after year two. If you could not, Y left you richer. That is why multiples sit next to IRR in every report.' },
    { kind: 'concept', q: 'You agree to buy a fund interest at 90% of its 30 September NAV of 50. Before closing the seller pays a capital call of 3 and receives a distribution of 5. What do you pay?', options: ['45', '43', '47', '48'], answer: 1, explain: '45 for the interest, <b>plus 3</b> to refund the call the seller paid, <b>minus 5</b> for the cash the seller kept = <b>43</b>. Secondary deals price at a reference date and adjust for flows after it. The buyer also takes over the unfunded commitment.' },
    { kind: 'concept', q: 'Why is a private-credit fund’s low reported volatility not proof of low risk?', options: ['Because values are appraised quarterly and smoothed, so moves appear late and small', 'Because loans never default', 'Because it uses daily prices', 'Because regulators set the values'], answer: 0, explain: 'Few observations plus careful appraisers give a smooth line. The economic risk is still there and shows up as defaults, payment-in-kind interest, or a gap between NAV and secondary bids. Risk teams “unsmooth” the series or use listed proxies.' },
    { kind: 'concept', q: 'An AI agent reads capital-call PDFs and extracts amount, due date, fund and bank account. Which design is acceptable?', options: ['Agent extracts and pays when confidence is above 95%', 'Agent updates the bank details it finds so the master data stays fresh', 'Agent replaces the document so nobody needs the PDF', 'Agent extracts; the amount is checked against unfunded commitment and history, bank details against the verified record; a person approves'], answer: 3, explain: 'Extraction is a good fit for a model; authority to pay is not. Deterministic checks (known fund, amount ≤ unfunded, arithmetic adds up, account matches), page references for each field, and dual approval keep both errors and fraud out. Keep the original document immutable.' }
  ],
  interview: [
    { q: 'What are private markets and how do the main types differ?', a: '<ul><li><b>Private equity (buyout)</b>: control of mature companies, with debt; return from growth, better operations, debt paydown and a higher sale price.</li><li><b>Venture capital</b>: minority stakes in young companies; a few winners dominate.</li><li><b>Private credit</b>: loans made directly, often floating-rate; return is mostly income, risk is default.</li><li><b>Real estate / infrastructure</b>: income plus appreciation, long lives, appraisals.</li><li><b>Hedge funds</b>: usually tradeable assets with leverage and shorting; investors enter and leave periodically instead of through calls and distributions.</li></ul><p>Common traits: limited investors, limited liquidity, manager-determined valuations and performance-based pay.</p>', lvl: 'core' },
    { q: 'Walk me through the life of a commitment.', a: '<p>Sign for 100. In the example fund the GP calls 25, 30, 20, 10 and 5 over five years (90 in total) and distributes 170 between years 3 and 10. The LP’s cumulative cash goes to −70 at the end of year 3, crosses zero in year 7 and ends at +80. TVPI 1.89×, net IRR about 17.1%. The dip is the <b>J-curve</b>: fees and costs come first, sales come later.</p>', fu: 'Why not call everything on day one? The IRR clock starts when cash arrives, and idle cash earns little. The cost moves to the LP, who must keep 100 available or accept liquidity risk.', lvl: 'core' },
    { q: 'Explain the distribution waterfall with numbers.', a: '<p>Contributed 100, proceeds 200 after four years, 8% hurdle compounded, 100% catch-up, 20% carry.</p><ol><li>Return of capital: 100 to LPs.</li><li>Preferred return: 100 × (1.08⁴ − 1) = 36.05 to LPs.</li><li>Catch-up: GP takes 9.01, which is 20% of 45.06.</li><li>Rest: 54.94 split 43.95 / 10.99.</li></ol><p>LP 180.00, GP 20.00: exactly 20% of the 100 profit. With proceeds of only 140 the LP gets 136.05 and the GP 3.95: the catch-up is incomplete. Below 136.05 the GP earns no carry.</p>', lvl: 'core' },
    { q: 'European versus American waterfall, and what is a clawback?', a: '<p><b>European</b> (whole fund): LPs receive all contributed capital and the preferred return before any carry. Safer for LPs, slower pay for the GP. <b>American</b> (deal by deal): carry is paid on each profitable exit, usually after making good earlier realised losses. The GP can end up overpaid, so a <b>clawback</b> obliges it to return the excess, often net of tax and tested at the end of the fund or at intervals. Escrow and personal guarantees back it up.</p>', lvl: 'deep' },
    { q: 'IRR, TVPI, DPI, RVPI: define and criticise each.', a: '<p><b>IRR</b>: the rate that makes the present value of all flows and the remaining NAV zero. Sensitive to timing, can be flattered by early exits and credit lines, and can have more than one solution when flows change sign repeatedly. <b>TVPI</b> = (distributions + NAV) / paid-in: ignores time, includes estimates. <b>DPI</b>: cash only, honest but low for young funds. <b>RVPI</b>: what is still at the GP’s valuation.</p><p>Since the GP controls the cash flows, money-weighted return is the normal headline here, unlike daily funds: see <a href="am-performance-risk.html">TWR vs MWR</a>. A <b>public market equivalent</b> asks what the same flows would have earned in an index.</p>', lvl: 'core' },
    { q: 'How does a subscription line change reported performance?', a: '<p>The fund borrows against LPs’ commitments, invests, and calls capital months later. Shorter time in the money raises IRR; interest lowers the multiple. Example: 100 → 200 over five years is 14.9% and 2.00×. With the call one year later and 6 of cost: 106 → 200 over four years, 17.2% and 1.89×. It can also move the hurdle test in the GP’s favour, if the preferred return runs only from the call date. LPs therefore ask for both views and add outstanding line balances to their unfunded amounts.</p>', lvl: 'deep' },
    { q: 'How are private assets valued, and what does the lag do to systems?', a: '<p>Quarterly fair value by the GP: multiples of comparable companies, discounted cash flow, recent transactions; Level 3 in accounting terms, with an annual audit. Statements arrive weeks to months later. A multi-asset fund or a pension must still produce its own value today, so it uses the last NAV, adjusted for flows and sometimes for market moves.</p><p>Design: two dates on each value (valuation, received), a status (estimate, final, audited), restatement support, and lookups “as known on”. A daily-priced product holding such assets, for example a target-date fund, needs a defined daily estimate method with oversight.</p>', lvl: 'deep' },
    { q: 'Hedge funds: explain fees, high-water marks, gates and side pockets.', a: '<p>Fees: a management fee on assets plus a performance fee on gains, often with a <b>high-water mark</b> and sometimes a hurdle. Example: 100 → 120, fee 4, mark 116. Falls to 104: no fee. Rises to 122: fee 20% × 6 = 1.20.</p><p>Liquidity terms: lock-up, redemption dates with notice, a <b>gate</b> that caps redemptions per date (requests are prorated), and <b>side pockets</b> that separate hard-to-sell assets so leaving investors cannot take only the liquid part. Because investors enter on different dates, fees are tracked per series or per investor (equalisation).</p>', lvl: 'core' },
    { q: 'What is a secondary, and what is a continuation fund?', a: '<p>In an <b>LP-led</b> secondary an investor sells its fund interest to another, at a percentage of a reference-date NAV adjusted for later flows; the GP must consent and update its register. In a <b>GP-led</b> deal the manager moves one or more assets from an old fund into a new <b>continuation fund</b>; existing LPs may cash out or roll. The conflict is clear, as the GP is on both sides, so price checks and advisory committee review matter. For systems both are ownership transfers in the middle of a cash-flow history.</p>', lvl: 'deep' },
    { q: 'How do ordinary investors get access? Compare interval, tender-offer and evergreen funds.', a: '<ul><li><b>Interval fund</b> (US, rule 23c-3): registered closed-end fund that must offer to repurchase 5% to 25% of shares at NAV every 3, 6 or 12 months.</li><li><b>Tender-offer fund</b>: registered closed-end fund whose board decides if and when to buy back shares.</li><li><b>Evergreen</b>: a general word for open-ended structures with no fixed end, investing new money continuously, with limited exits. No capital calls: the investor is fully invested at once.</li></ul><p>US direction, as of December 2026: in 2025 SEC staff dropped a long-standing practice of asking closed-end funds with more than 15% in private funds to sell only to accredited investors, and on 30 September 2026 the SEC proposed further changes to interval-fund liquidity rules, share classes and performance fees. Those are proposals, so check whether they were adopted.</p>', lvl: 'core' },
    { q: 'Can a US 401(k) plan hold private assets? What is the current position?', a: '<p>It was never flatly banned. The question is fiduciary duty under ERISA: prudence on cost, liquidity and valuation. An executive order in August 2025 (14330) asked for clearer rules. The Department of Labor proposed one in March 2026 and announced a <b>final rule on 8 December 2026</b>, “Fiduciary Duties in Selecting Designated Investment Alternatives”. As reported by law firms it gives a process-based <b>safe harbor</b> built on six factors: performance, fees, liquidity, valuation, benchmark and complexity. It covers all plan investments and does <b>not</b> require any plan to offer private assets. One firm gives an effective date in mid-February 2027; confirm it in the Federal Register and watch for litigation.</p><p>In practice exposure is expected mainly inside target-date funds or collective trusts, not as a stand-alone menu option. The engineering problem is daily valuation, daily participant transactions and a liquidity sleeve around assets priced quarterly. See <a href="am-distribution-recordkeeping.html">retirement recordkeeping</a>.</p>', lvl: 'core' },
    { q: 'What are the operations like, and where would you automate?', a: '<p>Document-heavy: subscription packs, capital-call and distribution notices, quarterly capital account statements, financial statements, and in the US a <b>Schedule K-1</b> per partner with its share of taxable income. A calendar-year partnership’s return is due 15 March, or 15 September with an extension, so many investors receive K-1s late and extend their own returns.</p><p>Pipeline: collect from portals and email → classify → extract to a typed schema → validate (known fund, arithmetic, amount ≤ unfunded, cumulative totals) → exception queue → approve → post cash and update positions → reconcile to the quarterly statement. ILPA publishes standard templates; its updated reporting template was due from Q1 2026 for funds still investing. Python agents fit classification and extraction; Java or SQL rules own validation and posting; people own approval.</p>', lvl: 'deep' },
    { q: 'How would you model private-fund positions in a database?', a: '<p>An event ledger, not a quantity: commitment, call, distribution (with return-of-capital, gain, income and recallable parts), fee, transfer, valuation. Everything else is derived: unfunded, paid-in, DPI, IRR. Each event stores the GP’s notice reference and version, notice date, due date and cash date. Corrections are new events that reverse and replace. Valuations are bitemporal. Unique key on (fund, investor, notice reference, version) makes repeated documents harmless.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked December 2026 from <b>search extracts, not full documents</b>:</p><ul><li><a href="https://www.dol.gov/index.php/newsroom/releases/ebsa/ebsa20261208" target="_blank" rel="noopener">DOL news release, 8 December 2026</a>; <a href="https://www.ropesgray.com/en/insights/alerts/2026/12/from-proposal-to-playbook-dol-finalizes-safe-harbor-for-selecting-dc-investments-paving-the-way-for" target="_blank" rel="noopener">Ropes &amp; Gray</a> and <a href="https://www.morganlewis.com/pubs/2026/12/dols-final-rule-on-plan-investment-selections-what-plan-sponsors-and-other-fiduciaries-need-to-know-and-implications-for-alternative-assets-and-other-investment-options" target="_blank" rel="noopener">Morgan Lewis</a> on the final rule.</li><li><a href="https://www.mofo.com/resources/insights/250818-sec-staff-issues-guidance-for-ce-fopfs" target="_blank" rel="noopener">MoFo, August 2025</a>: the 15% staff practice.</li><li><a href="https://www.kirkland.com/publications/kirkland-alert/2026/10/sec-proposes-significant-rulemakings-to-expand-and-modernize-retail-fund-access" target="_blank" rel="noopener">Kirkland, October 2026</a>: SEC proposals of 30 September 2026.</li><li><a href="https://ilpa.org/industry-guidance/templates-standards-model-documents/updated-ilpa-templates-hub" target="_blank" rel="noopener">ILPA templates hub</a>.</li><li><a href="https://carta.com/learn/startups/tax-planning/schedule-k-1-tax-form/" target="_blank" rel="noopener">Carta on Schedule K-1</a>.</li></ul><p>Fund terms (2/20, 8%, ten days’ notice) are common conventions. The partnership agreement of the fund always decides.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Waterfall tiers and IRR (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

record Terms(BigDecimal hurdle, BigDecimal catchUp, BigDecimal carry, boolean wholeFund) {
    Terms {   // a catch-up slower than the carry can never catch up
        if (catchUp.signum() != 0 && catchUp.compareTo(carry) <= 0) throw new IllegalArgumentException("catch-up must exceed carry");
    }
}
record Split(BigDecimal lpCapital, BigDecimal lpPreferred, BigDecimal lpProfit, BigDecimal gpCarry) {
    BigDecimal lpTotal() { return lpCapital.add(lpPreferred).add(lpProfit); }
}

final class Waterfall {
    static final MathContext MC = MathContext.DECIMAL64;

    /** One contribution, one exit, whole years. Real funds accrue the preferred return per dated flow. */
    static Split run(BigDecimal contributed, BigDecimal proceeds, int years, Terms t) {
        BigDecimal left = proceeds;
        BigDecimal capital = left.min(contributed);
        left = left.subtract(capital);

        BigDecimal prefDue = contributed.multiply(BigDecimal.ONE.add(t.hurdle()).pow(years).subtract(BigDecimal.ONE));
        BigDecimal pref = left.min(prefDue);
        left = left.subtract(pref);

        BigDecimal gp = BigDecimal.ZERO, lpProfit = BigDecimal.ZERO;
        if (t.catchUp().signum() > 0) {
            // size X so that catchUp * X = carry * (pref + X)
            BigDecimal size = pref.multiply(t.carry()).divide(t.catchUp().subtract(t.carry()), MC);
            BigDecimal tier = left.min(size);
            gp = tier.multiply(t.catchUp());
            lpProfit = tier.subtract(gp);
            left = left.subtract(tier);
        }
        BigDecimal gpSplit = left.multiply(t.carry());
        gp = gp.add(gpSplit);
        lpProfit = lpProfit.add(left.subtract(gpSplit));
        return cents(capital, pref, lpProfit, gp, proceeds);
    }

    /** Round, then give any rounding cent to the LP so the parts always add up to the cash paid. */
    private static Split cents(BigDecimal c, BigDecimal p, BigDecimal l, BigDecimal g, BigDecimal total) {
        BigDecimal rc = c.setScale(2, RoundingMode.HALF_UP), rp = p.setScale(2, RoundingMode.HALF_UP), rg = g.setScale(2, RoundingMode.HALF_UP);
        return new Split(rc, rp, total.setScale(2, RoundingMode.HALF_UP).subtract(rc).subtract(rp).subtract(rg), rg);
    }
}

record CashFlow(LocalDate date, BigDecimal amount) {}     // calls negative, distributions and final NAV positive

final class Irr {
    /** Dated IRR on an actual/365 basis. A rate, not money, so double is acceptable here. */
    static double solve(List<CashFlow> flows) {
        LocalDate t0 = flows.getFirst().date();
        double lo = -0.99, hi = 10;
        if (npv(flows, t0, lo) * npv(flows, t0, hi) > 0) throw new ArithmeticException("no sign change: IRR undefined");
        for (int i = 0; i < 200; i++) {
            double mid = (lo + hi) / 2;
            if (npv(flows, t0, mid) > 0) lo = mid; else hi = mid;
        }
        return (lo + hi) / 2;
    }
    private static double npv(List<CashFlow> flows, LocalDate t0, double r) {
        return flows.stream().mapToDouble(f ->
                f.amount().doubleValue() / Math.pow(1 + r, ChronoUnit.DAYS.between(t0, f.date()) / 365.0)).sum();
    }
}`, note: 'Tiers are data plus one ordered function. For an American waterfall run it per deal, then compare the total carry with the whole-fund result to get the clawback.' },
    { title: 'Commitment ledger (Postgres)', lang: 'sql', code: `CREATE TABLE commitment (
  commitment_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fund_id bigint NOT NULL, investor_id bigint NOT NULL,
  amount numeric(20,2) NOT NULL CHECK (amount > 0), currency char(3) NOT NULL, signed date NOT NULL,
  UNIQUE (fund_id, investor_id, signed)
);
CREATE TABLE pf_event (                              -- append only; a correction is a new version
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commitment_id bigint NOT NULL REFERENCES commitment,
  kind text NOT NULL CHECK (kind IN ('CALL','DISTRIBUTION')),
  notice_ref text NOT NULL, version int NOT NULL DEFAULT 1,
  notice_date date NOT NULL, due_date date NOT NULL, cash_date date,
  amount numeric(20,2) NOT NULL CHECK (amount > 0),
  recallable numeric(20,2) NOT NULL DEFAULT 0 CHECK (recallable >= 0 AND recallable <= amount),
  document_sha256 char(64) NOT NULL,
  approved_by text, UNIQUE (commitment_id, notice_ref, version)
);
CREATE TABLE pf_valuation (
  commitment_id bigint REFERENCES commitment, valuation_date date, received_at timestamptz DEFAULT now(),
  nav numeric(20,2) NOT NULL, status text NOT NULL CHECK (status IN ('ESTIMATE','FINAL','AUDITED')),
  PRIMARY KEY (commitment_id, valuation_date, received_at)
);

-- Position summary: the latest version of each notice, the latest NAV rolled forward by later flows.
WITH ev AS (
  SELECT DISTINCT ON (commitment_id, notice_ref) * FROM pf_event
  WHERE approved_by IS NOT NULL ORDER BY commitment_id, notice_ref, version DESC
), val AS (
  SELECT DISTINCT ON (commitment_id) * FROM pf_valuation
  ORDER BY commitment_id, valuation_date DESC, received_at DESC
), agg AS (
  SELECT c.commitment_id, c.amount AS committed, v.valuation_date, v.nav,
         coalesce(sum(e.amount) FILTER (WHERE kind = 'CALL'), 0)         AS called,
         coalesce(sum(e.amount) FILTER (WHERE kind = 'DISTRIBUTION'), 0) AS distributed,
         coalesce(sum(e.recallable), 0)                                  AS recallable,
         coalesce(sum(CASE kind WHEN 'CALL' THEN e.amount ELSE -e.amount END)
                  FILTER (WHERE e.cash_date > v.valuation_date), 0)      AS flows_since
  FROM commitment c LEFT JOIN ev e USING (commitment_id) LEFT JOIN val v USING (commitment_id)
  GROUP BY c.commitment_id, c.amount, v.valuation_date, v.nav
)
SELECT commitment_id, committed, called, committed - called + recallable AS unfunded,
       valuation_date, nav + flows_since AS estimated_nav,
       round(distributed / nullif(called, 0), 2)                     AS dpi,
       round((distributed + nav + flows_since) / nullif(called, 0), 2) AS tvpi
FROM agg;

-- Calls due in the next 5 days that nobody approved, or that exceed what is left to call.
SELECT e.event_id, e.notice_ref, e.due_date, e.amount, c.amount AS committed
FROM pf_event e JOIN commitment c USING (commitment_id)
WHERE e.kind = 'CALL' AND e.cash_date IS NULL
  AND (e.approved_by IS NULL AND e.due_date <= current_date + 5 OR e.amount > c.amount);`, note: 'The document hash plus the notice reference and version make a re-sent PDF harmless and give the auditor the exact file behind each number.' }
  ]
});
