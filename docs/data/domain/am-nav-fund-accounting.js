IA.register({
  track: 'domain',
  slug: 'am-nav-fund-accounting',
  title: 'NAV & fund accounting',
  tagline: 'The <b>net asset value per share</b> is the one price at which every investor buys and sells a mutual fund that day. It is <b>(assets − liabilities) ÷ shares outstanding</b>, struck after the market close, and every order received before the cutoff gets it without knowing it in advance.',
  tldr: {
    problem: 'If the NAV is wrong, every investor who dealt that day paid or received the wrong amount and the remaining investors silently gained or lost. If the NAV is predictable in advance, fast traders take money from long-term holders. The whole daily process exists to prevent both.',
    model: 'Each business day: <b>price</b> every holding at the close → add cash and receivables, <b>accrue</b> income and expenses → subtract liabilities → divide by yesterday’s closing <b>shares outstanding</b> → publish. Then apply today’s subscriptions and redemptions <b>at that NAV</b> (forward pricing), which changes shares outstanding for tomorrow.',
    hook: 'NAV = <b>what the fund owns, minus what it owes, per share</b>. Orders in before 4 pm ET get today’s unknown NAV; orders after get tomorrow’s.',
    facts: [
      { v: 'Rule 22c-1', l: 'the SEC forward pricing rule: fund orders must receive the next NAV computed after receipt, never a known past price' },
      { v: 'Levels 1 · 2 · 3', l: 'the fair value hierarchy: quoted price in an active market; other observable inputs; unobservable inputs (model)' },
      { v: '$1.00', l: 'the stable share price US government and retail money market funds aim to keep under SEC Rule 2a-7' }
    ]
  },
  intro: {
    what: 'A mutual fund has no market price. Its shares are worth a slice of the portfolio, so someone must work out the portfolio’s value every day. That is <b>fund accounting</b>: keeping the fund’s official books (the <b>accounting book of record</b>, ABOR) and producing the NAV. It is usually done by a fund administrator, checked by the manager, and overseen by the fund board. Orders flow in from the <a href="am-distribution-recordkeeping.html">transfer agent</a>; trades flow in from the <a href="am-order-lifecycle.html">order lifecycle</a>; prices and corporate actions come from <a href="am-reference-data.html">reference data</a>.',
    analogy: { icon: '🍕', title: 'A shared pizza priced at closing time', text: 'Each evening the restaurant weighs the whole pizza (prices the portfolio), subtracts the unpaid bill (liabilities) and divides by the number of slices (shares). Anyone who asked to buy or sell a slice before closing pays that evening’s price per slice, which nobody knew when they asked. New buyers add dough and get new slices, so nobody else’s slice shrinks.' },
    steps: [
      { t: 'Capture the day’s activity', d: 'Portfolio trades, corporate actions, income, expenses and shareholder activity are booked. In US fund accounting, portfolio trades are normally reflected in the NAV on the business day <b>after</b> trade date (“T+1 accounting”), which SEC Rule 2a-4 permits.' },
      { t: 'Price every holding', d: 'Equities at the closing price of their main exchange; bonds at an <a href="am-fixed-income.html">evaluated price</a> from a pricing vendor; funds at their NAV; currencies at a fixed snapshot rate. Anything without a reliable market price gets a <b>fair value</b>.' },
      { t: 'Accrue income and expenses', d: 'Bond interest accrues every day. Dividends are recognised on <b>ex-date</b>. The management fee and other expenses accrue daily as liabilities, so each day’s investors bear that day’s cost.', code: 'daily_fee = net_assets × annual_rate / 365' },
      { t: 'Compute NAV per share', d: 'Net assets = assets − liabilities. Divide by shares outstanding. US funds publish NAV to the cent (rounded to two decimals); money market funds and many non-US funds use more decimals.', code: 'NAV = (98,450,000 + 1,850,000 + 215,000 − 42,500 − 472,500) / 4,000,000 = 25.00' },
      { t: 'Check and release', d: 'Tolerance checks (price moves vs the market, NAV move vs benchmark), reconciliations to the custodian, review and sign-off. The NAV goes to the transfer agent, NASDAQ and data vendors in the early evening.' },
      { t: 'Price the shareholder orders', d: 'A $10,000 purchase at NAV 25.00 creates 400 shares. A redemption cancels shares and creates a payable. This <b>capital stock activity</b> changes cash and shares outstanding in tomorrow’s NAV.' }
    ],
    widget: 'am-nav-fund-accounting-intro',
    terms: [
      ['NAV', 'Net asset value. Total: assets minus liabilities. Per share: that total divided by shares outstanding.'],
      ['Forward pricing', 'An order is executed at the next NAV calculated after it is received, so the investor never deals at a price already known.'],
      ['Accrual', 'Recognising income or expense on the day it is earned or incurred, not the day cash moves.'],
      ['Fair value', 'A good-faith estimate of the price a holding would fetch, used when no current market quote is available or reliable.'],
      ['Stale price', 'A price that no longer reflects current information, for example a closing price from a market that shut hours ago.'],
      ['Share class', 'Different fee and distribution arrangements over the same portfolio. Each class has its own expenses, so its own NAV.'],
      ['Ex-date', 'First day a buyer no longer receives a declared distribution. The fund’s NAV falls by the distribution on this day.'],
      ['Swing pricing', 'Adjusting the dealing NAV up on net inflows or down on net outflows so that transacting investors pay the trading costs they cause.']
    ]
  },
  visual: {
    title: 'Build tonight’s NAV',
    caption: 'Change the closing prices, the accruals and the size of today’s purchase, then switch the stale price on. The widget builds the NAV line by line and prices the purchase at it. With a stale price, the buyer receives too many shares and the gap is taken from the existing shareholders: this is dilution, the reason for fair value pricing.'
  },
  gotchas: [
    { trap: 'Using today’s orders in today’s shares outstanding', why: 'Today’s subscriptions and redemptions are priced <b>at</b> today’s NAV, so they cannot be part of its calculation. They are booked as capital stock activity and appear in assets and shares outstanding from the next valuation. Adding the cash and the shares together today would not change NAV per share anyway, but adding only one of them corrupts it.', fix: 'Sequence the batch: strike NAV on opening shares, price the orders, then roll shares and cash receivable/payable forward.' },
    { trap: 'Treating a late order as today’s', why: 'An order received after the fund’s pricing time (4 pm Eastern for almost all US funds) must get the next day’s NAV. Letting favoured clients trade after the close at the 4 pm price was the <b>late trading</b> scandal of 2003. It is illegal because the trader already knows post-close news.', fix: 'Trusted, auditable receive timestamps at the point of order acceptance; intermediaries may transmit orders later but must have <b>received</b> them before the cutoff. No manual backdating without a controlled as-of process.' },
    { trap: 'Pricing foreign holdings at their local close without review', why: 'A Tokyo close is about 14 hours old at 4 pm in New York. If US markets moved sharply in between, the NAV is predictably wrong and <b>market timers</b> can buy or sell against it at the expense of long-term holders.', fix: 'Fair value pricing: when a trigger is met (for example a US index move above a threshold), adjust foreign closing prices with a vendor’s factors. In the US the board oversees fair valuation and may designate the adviser to perform it (Rule 2a-5).' },
    { trap: 'Thinking a distribution makes investors richer', why: 'On ex-date the NAV drops by the per-share distribution. An investor with 100 shares at 25.00 who receives 0.50 per share ends with 100 shares at 24.50 plus 50.00 cash (or 2.041 more shares if reinvested). Total value is unchanged, but the distribution is taxable in a taxable account.', fix: 'Performance must be computed on a <b>total return</b> basis that reinvests distributions; price charts alone show a false loss. See <a href="am-performance-risk.html">performance</a>.' },
    { trap: 'One NAV for all share classes', why: 'Classes share the portfolio but not the expenses. A class with a 0.80% expense ratio accrues more cost each day than one at 0.45%, so their NAVs drift apart. Class-specific items (distribution fees, transfer agency fees, currency hedges in UCITS) are booked only to that class.', fix: 'Allocate fund-level income, gains and common expenses to classes by their relative net assets each day, then deduct class-specific expenses. Keep a NAV series per class.' },
    { trap: 'Quoting NAV error thresholds as law', why: 'A widely used US industry convention treats an error as material when it is at least <b>one cent per share</b>, with shareholder accounts reprocessed when the error is at least <b>half of one percent</b> of NAV. These come from industry practice and fund policies, not one universal rule. Other jurisdictions set their own thresholds by fund type.', fix: 'Read the fund’s NAV error policy. Systems should make the thresholds configuration per fund, with effective dates.' },
    { trap: 'Floating-point money and rounding in the wrong place', why: 'NAV per share is rounded for publication, but intermediate values (net assets, accruals, class allocations) must keep full precision. Rounding early, or using binary floating point, produces penny differences that multiply across millions of shares and never reconcile.', fix: 'Decimal types end to end, documented rounding at defined points (NAV per share, shares issued, cash paid), and a control total that net assets = Σ class net assets.' }
  ],
  scenarios: [
    { title: 'NAV jumps 3% while the market is flat', symptom: 'The evening tolerance check flags a NAV rise of 3.1% against a benchmark move of 0.2%.', cause: 'A 2-for-1 stock split took effect today. The corporate action was applied, so the position quantity doubled, but the price file still carried yesterday’s unsplit price for that security. The holding was valued at twice its worth. (The mirror image, a halved price on an undoubled quantity, makes the NAV fall.)', fix: 'Hold the NAV, correct the price, rerun. Add a control that compares each security’s day-on-day price change to its market and to corporate action events: a 50% move with a split on file is expected, a 0% move with a split on file is the error. See <a href="am-reference-data.html">corporate actions</a>.' },
    { title: 'A NAV error is found two weeks later', symptom: 'A bond was priced from a stale vendor quote for ten business days. Corrected NAVs are 20.12 against published 20.00 on the worst day.', cause: 'The vendor stopped updating the bond and repeated the last price. The unchanged-price check existed but the exception queue was not reviewed.', fix: 'Quantify: 0.12 / 20.12 = 0.60%, above the fund’s 0.5% threshold, so shareholder transactions on affected days are <b>reprocessed</b>. Redeemers who were underpaid receive the difference; the fund is made whole for any net loss, normally by the party at fault. Report to the board. Make stale-price exceptions block sign-off after N days.' },
    { title: 'Cash break with the custodian', symptom: 'The fund’s books show $1.4m more cash than the custodian statement.', cause: 'A dividend was accrued and then marked as received on pay date by an automatic rule, but the issuer paid a day late. Separately, a foreign dividend arrived net of withholding tax while the books assumed the gross amount.', fix: 'Reconcile cash daily at transaction level; keep receivables open until the custodian confirms receipt; model withholding tax and the reclaimable part as its own receivable.' },
    { title: 'Arbitrageurs dilute an international fund', symptom: 'Large purchases arrive on days when US markets rally after Asia has closed, followed by redemptions days later. Long-term returns lag the portfolio’s.', cause: 'The NAV used stale local closes: NAV 10.00 when a fair estimate was 10.20. A $1,000,000 purchase received 100,000 shares instead of 98,039. The 1,961 extra shares, worth about $20,000, came out of existing holders.', fix: 'Fair value triggers and vendor adjustment factors, plus frequent-trading policies and redemption fees, and shareholder-level trade data from intermediaries (SEC Rule 22c-2) to see timers inside omnibus accounts.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Compute the NAV per share from the balance sheet items. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal securities = new BigDecimal("98450000.00");   // holdings at today's closing prices
        BigDecimal cash = new BigDecimal("1850000.00");
        BigDecimal incomeReceivable = new BigDecimal("215000.00");
        BigDecimal accruedFees = new BigDecimal("42500.00");     // management fee accrued, not yet paid
        BigDecimal payables = new BigDecimal("472500.00");       // unsettled purchases, redemptions payable
        BigDecimal shares = new BigDecimal("4000000");
        BigDecimal netAssets = securities.add(cash).add(incomeReceivable).subtract(accruedFees).subtract(payables);
        BigDecimal nav = netAssets.divide(shares, 2, RoundingMode.HALF_UP);
        System.out.println(netAssets + " / " + shares + " = " + nav);
    }
}`, options: ['100515000.00 / 4000000 = 25.13', '100000000.00 / 4000000 = 25.00', '100300000.00 / 4000000 = 25.08', '100085000.00 / 4000000 = 25.02'], answer: 1, run: true, expect: '100000000.00 / 4000000 = 25.00', explain: 'Assets: 98,450,000 + 1,850,000 + 215,000 = 100,515,000. Liabilities: 42,500 + 472,500 = 515,000. Net assets <b>100,000,000</b> over 4,000,000 shares = <b>25.00</b>. Forgetting liabilities gives 25.13.' },
    { kind: 'predict', q: 'Two $10,000 purchases arrive on Monday at 15:59 and 16:05 Eastern. Monday’s NAV is 25.00, Tuesday’s 25.40. How many shares does each get?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalTime;

public class Main {
    public static void main(String[] a) {
        BigDecimal navMonday = new BigDecimal("25.00"), navTuesday = new BigDecimal("25.40");
        BigDecimal amount = new BigDecimal("10000.00");
        LocalTime cutoff = LocalTime.of(16, 0);              // 4:00 pm Eastern
        for (LocalTime received : new LocalTime[] { LocalTime.of(15, 59), LocalTime.of(16, 5) }) {
            // forward pricing: the order gets the NEXT NAV computed after it is received
            BigDecimal nav = received.isBefore(cutoff) ? navMonday : navTuesday;
            BigDecimal shares = amount.divide(nav, 3, RoundingMode.HALF_UP);
            System.out.print(received + "->" + shares + " ");
        }
        System.out.println();
    }
}`, options: ['15:59->400.000 16:05->400.000', '15:59->400.000 16:05->393.701', '15:59->393.701 16:05->393.701', '15:59->393.701 16:05->400.000'], answer: 1, run: true, expect: '15:59->400.000 16:05->393.701', explain: 'The 15:59 order gets Monday’s NAV: 10,000 / 25.00 = <b>400</b> shares. The 16:05 order missed the cutoff and gets Tuesday’s: 10,000 / 25.40 = <b>393.701</b>. Giving the late order Monday’s price is late trading.' },
    { kind: 'predict', q: 'A NAV was published as 20.00 but should have been 20.12. An investor redeemed 5,000 shares that day. What does the check print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal wrongNav = new BigDecimal("20.00"), rightNav = new BigDecimal("20.12");
        BigDecimal errPct = rightNav.subtract(wrongNav).abs().multiply(new BigDecimal("100"))
                .divide(rightNav, 2, RoundingMode.HALF_UP);
        boolean material = errPct.compareTo(new BigDecimal("0.50")) >= 0;   // common 0.5% convention
        // an investor redeemed 5,000 shares at the understated NAV
        BigDecimal owed = rightNav.subtract(wrongNav).multiply(new BigDecimal("5000"));
        System.out.println(errPct + "% material=" + material + " owed=" + owed);
    }
}`, options: ['0.60% material=true owed=600.00', '0.60% material=false owed=0.00', '0.12% material=false owed=600.00', '6.00% material=true owed=6000.00'], answer: 0, run: true, expect: '0.60% material=true owed=600.00', explain: '0.12 / 20.12 = <b>0.60%</b>, above the common 0.5% convention, so accounts are reprocessed. The redeemer was underpaid 0.12 × 5,000 = <b>$600</b>. A purchaser that day received too many shares, which is corrected the other way.' },
    { kind: 'concept', q: 'A fund’s NAV is 25.00. It goes ex-distribution of 0.50 per share today and the portfolio value is otherwise unchanged. What is tonight’s NAV and the value held by an investor with 100 shares who takes cash?', options: ['25.00; 2,550', '24.50; 2,450 in shares plus 50 cash = 2,500', '24.50; 2,450 total', '25.50; 2,550'], answer: 1, explain: 'The distribution moves value out of the fund to the shareholder. NAV falls to <b>24.50</b>; the investor has 2,450 in shares and 50 in cash: still 2,500.' },
    { kind: 'concept', q: 'When is a dividend on a stock held by the fund first included in the fund’s NAV?', options: ['On declaration date', 'On ex-date, as a receivable', 'On record date', 'On pay date, when cash arrives'], answer: 1, explain: 'On ex-date the stock’s price drops by roughly the dividend, so the fund books the dividend receivable the same day to keep the NAV whole. Cash arriving on pay date just converts the receivable to cash.' },
    { kind: 'concept', q: 'An ETF’s NAV is 50.00 and its last traded price is 50.20. What is this called and who can profit from closing the gap?', options: ['A 0.4% discount; retail investors redeem at NAV', 'A 0.4% premium; authorised participants create shares by delivering the basket and sell the ETF shares', 'A NAV error; the fund accountant must reprice', 'Swing pricing; the fund keeps the difference'], answer: 1, explain: '0.20 / 50.00 = 0.4% <b>premium</b>. APs buy the underlying basket, exchange it for new ETF shares at NAV and sell them at the higher market price, which pushes the price back toward NAV.' },
    { kind: 'concept', q: 'A UCITS fund with NAV 100.00 has net subscriptions above its swing threshold and a swing factor of 0.20%. At what price do today’s investors deal?', options: ['Subscribers at 100.20, redeemers at 99.80', 'Everyone at 100.20', 'Everyone at 100.00, with a levy paid later', 'Everyone at 99.80'], answer: 1, explain: 'With (full or partial) swing pricing there is still one dealing price. Net inflows swing it <b>up</b> to 100.20 for all of that day’s dealers; net outflows would swing it down. An anti-dilution <b>levy</b> is the alternative: a separate charge on the transacting investors.' },
    { kind: 'concept', q: 'Which holding is most likely Level 3 in the fair value hierarchy?', options: ['A large listed US stock', 'A US Treasury note priced by a vendor from dealer quotes', 'Shares in a private company valued with a model', 'An exchange-traded future'], answer: 2, explain: 'Level 1 is an unadjusted quoted price in an active market (the stock, the future). Level 2 uses observable inputs such as quotes for similar bonds. Level 3 relies on significant unobservable inputs: private holdings, some distressed or illiquid securities.' }
  ],
  interview: [
    { q: 'How is a mutual fund’s NAV calculated? Give a number.', a: '<p>Net assets divided by shares outstanding. Example: securities at market value 98.45m, cash 1.85m, income receivable 0.215m; liabilities are accrued fees 0.0425m and payables 0.4725m. Net assets = 100.515m − 0.515m = <b>100m</b>. With 4m shares outstanding, NAV = <b>$25.00</b>. It is struck once a day after the 4 pm Eastern close and applied to all orders received before the cutoff.</p>', lvl: 'core' },
    { q: 'What is forward pricing and why does it exist?', a: '<p>Under SEC Rule 22c-1 an order is executed at the <b>next</b> NAV computed after the fund or its agent receives it. Investors therefore deal “blind”. If dealing at a known past price were allowed, anyone who saw the market rise after the price was fixed could buy cheap shares risk-free, and the gain would come from the other shareholders. Late trading (2003) broke this rule directly; market timing exploited stale prices within the rule.</p>', fu: 'How do intermediaries fit? A plan recordkeeper or broker that receives orders before 4 pm may transmit the netted order later that evening and still get that day’s NAV, which is why receipt timestamps are audited.', lvl: 'core' },
    { q: 'Walk through the daily NAV cycle and its controls.', a: '<ol><li>Load trades, corporate actions, capital stock activity, expenses.</li><li>Load prices and FX rates; apply the vendor hierarchy; run tolerance, stale and missing-price checks.</li><li>Post accruals: interest, dividends on ex-date, fees.</li><li>Reconcile positions and cash to the custodian.</li><li>Compute class-level net assets and NAV per share; compare the day’s move with the benchmark.</li><li>Review and sign off; release to the transfer agent and vendors (NASDAQ needs US fund prices in the early evening for next-day publication).</li></ol><p>The deadline is hard, so the design goal is that exceptions surface early in the afternoon, not at 6 pm.</p>', lvl: 'core' },
    { q: 'What is fair value pricing and when is it used?', a: '<p>A good-faith estimate used when a market quotation is not readily available or not reliable: halted or delisted stocks, thinly traded bonds, private holdings, and foreign securities whose markets closed long before the fund’s pricing time when a significant event has happened since. In the US, Rule 2a-5 lets the board designate the adviser as valuation designee, with documented methodologies, testing and reporting. Fair value protects existing shareholders from dilution.</p>', lvl: 'deep' },
    { q: 'Explain accruals in a fund.', a: '<p>Every day’s NAV should carry that day’s income and cost. <b>Interest</b> on a bond accrues daily from the last coupon date according to its day-count convention. <b>Dividends</b> are booked as receivable on ex-date. <b>Expenses</b> such as the management fee accrue daily on net assets and are paid monthly; fixed costs like audit fees are spread over the year from a budget. When cash moves, the receivable or payable is cleared; NAV does not change.</p>', lvl: 'core' },
    { q: 'How do subscriptions and redemptions affect the NAV per share?', a: '<p>They should not affect it at all: a buyer pays exactly NAV and receives new shares; a seller’s shares are cancelled for exactly NAV. Net assets and shares move together. In practice the fund must then invest or raise that cash, paying spreads and commissions, and that cost falls on all shareholders. Swing pricing, anti-dilution levies and redemption fees exist to pass the cost to the transacting investors.</p>', lvl: 'core' },
    { q: 'What is swing pricing and why is it common in Europe but not the US?', a: '<p>When net flows exceed a threshold, the NAV is adjusted by a swing factor (an estimate of dealing costs) in the direction of the flow. UCITS in Luxembourg and Ireland use it widely; their transfer agents know the day’s net flow before the NAV is finalised. In the US it has been permitted since 2018 but is rarely if ever used: much of the order flow arrives from intermediaries hours after 4 pm, so the fund does not know its net flow when it strikes the NAV.</p>', lvl: 'deep' },
    { q: 'How does a money market fund keep a $1.00 price?', a: '<p>Under SEC Rule 2a-7 it holds very short, high-quality instruments. Government and retail money market funds may value at amortised cost and round the price to the nearest cent, so small fluctuations disappear; they also monitor a market-based “shadow” NAV. If that fell below $0.995 the fund would “break the buck”, as one large fund did in September 2008. Since reforms that took effect in 2016, institutional prime funds must float their NAV to four decimals. Later reforms changed liquidity fees and gates; check current rules for details.</p>', lvl: 'deep' },
    { q: 'ETF NAV vs market price?', a: '<p>The ETF computes a NAV once a day like any fund. Its shares also trade on exchange at a market price set by supply and demand. The difference is the <b>premium or discount</b>. Authorised participants arbitrage it through creation and redemption. During the day an indicative value (iNAV) may be published from live prices of the basket. Gaps widen when the underlying market is closed or illiquid; that is information, not an error.</p>', lvl: 'core' },
    { q: 'What happens when a NAV error is discovered?', a: '<p>Quantify the impact per share and as a percentage for each affected day, apply the fund’s materiality policy, correct the books, and where material <b>reprocess</b> shareholder transactions at the right NAV. Investors who were disadvantaged are compensated; the fund is reimbursed for net losses, normally by the party responsible (adviser or administrator). Document root cause and report to the board. Small errors below thresholds are corrected going forward without reprocessing.</p>', fu: 'System implication: you need bitemporal data. The published NAV stays as “what we said”; the corrected NAV is “what was true”, and both must be queryable.', lvl: 'deep' },
    { q: 'How would you design a NAV engine for restatement and audit?', a: '<p>Immutable inputs per valuation date (positions snapshot, price set, accrual set, capital activity) each with a version; a NAV run references exact input versions and produces a result that is never overwritten. Corrections create a new run for the same valuation date. Controls are part of the pipeline with recorded outcomes and overrides. Use decimals with explicit rounding stages. Publish only from a signed-off run, with an idempotent delivery to the transfer agent keyed by fund, class, date and run.</p>', lvl: 'deep' },
    { q: 'What are tax lots and why does fund accounting track them?', a: '<p>Each purchase of a security is a <b>lot</b> with its own date and cost. When the fund sells, a lot selection method (highest cost first, first in first out, specific identification) determines the realised gain or loss and whether it is short or long term. Realised gains feed the fund’s required distributions to shareholders, so lot data affects what investors are taxed on. Shareholders have their own lots in fund shares, kept by the transfer agent or broker for tax reporting: see <a href="am-portfolio-construction.html">tax lots and wash sales</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'NAV calculation with class allocation (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

record Holding(String instrumentId, BigDecimal quantity, BigDecimal price, BigDecimal fxToBase) {
    BigDecimal marketValue() { return quantity.multiply(price).multiply(fxToBase); }
}
record ShareClass(String id, BigDecimal sharesOutstanding, BigDecimal priorNetAssets, BigDecimal annualExpenseRate) {}
record ClassNav(String classId, BigDecimal netAssets, BigDecimal navPerShare) {}

final class NavCalculator {
    private static final BigDecimal DAYS = BigDecimal.valueOf(365);

    /** Fund-level net assets before class expenses are shared by each class's prior-day net assets. */
    List<ClassNav> strike(List<Holding> holdings, BigDecimal cash, BigDecimal receivables,
                          BigDecimal fundLevelLiabilities, List<ShareClass> classes) {
        BigDecimal gross = holdings.stream().map(Holding::marketValue).reduce(BigDecimal.ZERO, BigDecimal::add)
                .add(cash).add(receivables).subtract(fundLevelLiabilities);
        BigDecimal priorTotal = classes.stream().map(ShareClass::priorNetAssets).reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ClassNav> out = new ArrayList<>();
        for (ShareClass c : classes) {
            BigDecimal share = gross.multiply(c.priorNetAssets()).divide(priorTotal, 10, RoundingMode.HALF_UP);
            BigDecimal classFee = share.multiply(c.annualExpenseRate()).divide(DAYS, 10, RoundingMode.HALF_UP);
            BigDecimal net = share.subtract(classFee);                       // keep full precision here
            BigDecimal nav = net.divide(c.sharesOutstanding(), 2, RoundingMode.HALF_UP);   // round only for publication
            out.add(new ClassNav(c.id(), net, nav));
        }
        return out;
    }
}

/** Forward pricing: which valuation date does an order belong to? */
record FundOrder(String accountId, java.time.ZonedDateTime receivedAt, BigDecimal amount) {
    java.time.LocalDate valuationDate(java.time.LocalTime cutoff, BusinessCalendar cal) {
        var et = receivedAt.withZoneSameInstant(java.time.ZoneId.of("America/New_York"));
        var day = et.toLocalDate();
        boolean inTime = cal.isBusinessDay(day) && et.toLocalTime().isBefore(cutoff);
        return inTime ? day : cal.nextBusinessDay(day);
    }
}
interface BusinessCalendar { boolean isBusinessDay(java.time.LocalDate d); java.time.LocalDate nextBusinessDay(java.time.LocalDate d); }` },
    { title: 'Versioned NAV runs & price checks (Postgres)', lang: 'sql', code: `CREATE TABLE nav_run (
  run_id         bigserial PRIMARY KEY,
  fund_id        text NOT NULL,
  share_class    text NOT NULL,
  valuation_date date NOT NULL,
  version        int  NOT NULL,                 -- 1 = original, 2+ = restatement
  net_assets     numeric(22,6) NOT NULL,
  shares_out     numeric(22,6) NOT NULL,
  nav_per_share  numeric(14,4) NOT NULL,
  status         text NOT NULL CHECK (status IN ('DRAFT','SIGNED_OFF','PUBLISHED','SUPERSEDED')),
  price_set_id   bigint NOT NULL,               -- exact inputs used
  signed_off_by  text, signed_off_at timestamptz,
  UNIQUE (fund_id, share_class, valuation_date, version)
);

-- Control 1: prices that moved too much, or not at all for several days (stale).
SELECT p.instrument_id, p.price, prev.price AS prior_price,
       round((p.price / prev.price - 1) * 100, 2) AS pct_move,
       p.unchanged_days
FROM price p
JOIN price prev ON prev.instrument_id = p.instrument_id AND prev.price_date = p.price_date - 1
WHERE p.price_date = DATE '2026-12-15'
  AND (abs(p.price / prev.price - 1) > 0.10 OR p.unchanged_days >= 3)
  AND NOT EXISTS (SELECT 1 FROM corporate_action ca          -- a split explains a big move
                  WHERE ca.instrument_id = p.instrument_id AND ca.ex_date = p.price_date);

-- Control 2: NAV error impact against the fund's own thresholds.
SELECT o.fund_id, o.valuation_date, o.nav_per_share AS published, c.nav_per_share AS corrected,
       abs(c.nav_per_share - o.nav_per_share)                              AS error_per_share,
       round(abs(c.nav_per_share - o.nav_per_share) / c.nav_per_share * 100, 3) AS error_pct,
       abs(c.nav_per_share - o.nav_per_share) >= pol.min_per_share
         AND abs(c.nav_per_share - o.nav_per_share) / c.nav_per_share >= pol.reprocess_pct AS reprocess
FROM nav_run o
JOIN nav_run c   USING (fund_id, share_class, valuation_date)
JOIN nav_error_policy pol USING (fund_id)
WHERE o.version = 1 AND c.version = (SELECT max(version) FROM nav_run x
        WHERE x.fund_id = o.fund_id AND x.share_class = o.share_class AND x.valuation_date = o.valuation_date)
  AND c.version > 1;`, note: 'Thresholds live in <code>nav_error_policy</code> because they are fund policy, not constants. A restated NAV is a new row; the published one is kept.' }
  ]
});
