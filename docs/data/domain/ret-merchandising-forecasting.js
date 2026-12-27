IA.register({
  track: 'domain',
  slug: 'ret-merchandising-forecasting',
  title: 'Merchandising, suppliers & forecasting',
  tagline: 'Merchandising decides <b>what to sell, how much to buy, where to put it and when to give up on it</b>. Every one of those decisions is a bet on demand that nobody can see yet. This page follows the money from the budget to the purchase order, the supplier’s invoice, the forecast and the final markdown, and shows how to size a bet when being <b>short</b> and being <b>long</b> do not cost the same.',
  tldr: {
    problem: 'A buyer orders 5,000 cases for a phone that sells half as well as planned. The next month there is no budget left for the case everybody wants. The supplier invoices 500 where 480 arrived. The forecast was adjusted in three meetings, and nobody can say whether that helped. None of this is bad luck alone. Each step had a number that could have been checked.',
    model: 'A <b>plan</b> in money (sales, stock, markdowns) gives each buyer an <b>open-to-buy</b>. Purchase orders spend it. Goods and invoices are <b>matched</b> to the order, and suppliers pay for part of the risk. A <b>forecast</b> is a range, not a number. The order size picks a point in that range by comparing the <b>cost of one too few</b> with the <b>cost of one too many</b>. What is left over is cleared by <b>markdown</b>.',
    hook: 'For any quantity in the plan ask: what does one unit <b>too few</b> cost, what does one <b>too many</b> cost, who pays for each, and how wrong were we last time?',
    facts: [
      { v: '4-5-4', l: 'weeks per month in each quarter of the US retail calendar. 52 weeks are 364 days, so a 53rd week is added every five or six years: fiscal 2023, and next 2028' },
      { v: 'Cu ÷ (Cu + Co)', l: 'the newsvendor rule: buy up to this quantile of demand, where Cu is the cost of one unit short and Co the cost of one unit over' },
      { v: '3 documents', l: 'must agree before a supplier is paid: purchase order, goods receipt, invoice' }
    ]
  },
  intro: {
    what: 'A retailer’s money is spent before the customer arrives. Months ahead, <b>merchants</b> (also called buyers) choose the products, agree prices with suppliers and commit to quantities. <b>Planners</b> turn a sales target into budgets, stores into groups, and history into forecasts. If they buy too little, customers leave with empty hands. If they buy too much, the money sits on shelves until it is cleared at a loss. The systems behind this are planning tools, purchase orders, supplier contracts and forecasts, and they decide more profit than any screen the customer sees.',
    analogy: { icon: '📰', title: 'The newspaper seller at dawn', text: 'A newspaper seller buys his papers at five in the morning. If he buys too few, he misses sales he could have made. If he buys too many, yesterday’s papers are worth almost nothing. He does not need to know exactly how many people will come. He needs to know how likely each number is, and which mistake hurts more. Phones and cases age more slowly than newspapers, but the question is the same.' },
    steps: [
      { t: 'Set the money plan', d: 'Finance and merchandising agree sales, margin, markdowns and stock per department and month, on a retail calendar.' },
      { t: 'Choose the assortment', d: 'Which products go into which group of stores, how many choices per category, and how they sit on the shelf.' },
      { t: 'Forecast demand', d: 'Estimate units per product, store and week: a normal level, the season, the promotions, and new items based on similar old ones.' },
      { t: 'Decide the buy', d: 'Turn forecast, stock and budget into quantities. For short-lived goods choose a quantile, not the average.' },
      { t: 'Order and receive', d: 'Send the purchase order, track the shipment, count the goods. The full cost includes freight and duty.' },
      { t: 'Match and pay', d: 'Compare order, receipt and invoice. Pay what agrees, hold what does not, and claim the allowances the supplier promised.' },
      { t: 'Allocate', d: 'Send stock to stores. When it is scarce, keep some back until the first days show where it sells.' },
      { t: 'Read and clear', d: 'Compare sales with plan each week, reorder winners, mark down losers early, and measure who improved the forecast.' }
    ],
    widget: 'ret-merchandising-forecasting-intro',
    terms: [
      ['merchandise hierarchy', 'The tree used for plans and reports: company, division, department, class, subclass, product, SKU.'],
      ['assortment', 'The set of products offered. Wide = many categories, deep = many choices in one.'],
      ['open-to-buy (OTB)', 'The budget still free for new orders in a period.'],
      ['landed cost', 'What a unit costs when it arrives: price plus freight, insurance, duty and handling.'],
      ['allowance', 'Money or a price reduction a supplier gives for a reason: volume, advertising, damage, a price drop.'],
      ['price protection', 'The supplier credits you for stock you still hold when it lowers its price. Common for phones and electronics.'],
      ['three-way match', 'Checking purchase order, receipt and invoice against each other before paying.'],
      ['WAPE', 'Weighted absolute percentage error: sum of absolute errors ÷ sum of actual sales.'],
      ['bias', 'The average direction of the error: too high or too low overall.'],
      ['service level', 'The chance that demand in a period is fully covered by stock.'],
      ['sell-through', 'Units sold ÷ units received, over a stated time.'],
      ['cannibalisation', 'Sales a new or promoted item takes from your own other items.']
    ]
  },
  visual: {
    title: 'How many to buy, and where to send them',
    caption: '<b>First tab</b>: demand is uncertain. Set price, cost and what a leftover is worth, then drag your order and compare it with the best one. <b>Second tab</b>: a launch has fewer phones than demand. Choose a rule and how much to hold back, and see what happens when the forecast turns out wrong per store.'
  },
  gotchas: [
    { trap: 'Learning demand from sales when the shelf was empty', why: 'Sales are the smaller of demand and stock. An item that sold 40 in four days and then ran out had more than 40 in demand. If the forecast learns 40, the next order is small, the shelf is empty again, and the system has taught itself to undersell.', fix: 'Store daily stock beside daily sales. Mark days without stock as <b>censored</b> and estimate what would have sold: 10 a day × 7 = 70, not 40. Do the same for launches limited by supply.' },
    { trap: 'Ordering the average forecast', why: 'The average ignores the cost of being wrong. For a case with a margin of 21 and a loss of 9 per leftover, too few hurts more than twice as much as too many.', fix: 'Ask the forecast for <b>quantiles</b> and order at Cu ÷ (Cu + Co): here 21 ÷ 30 = 70%. For goods that can be reordered every week the same idea becomes safety stock, see <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.' },
    { trap: 'Reporting only MAPE', why: 'MAPE averages percentage errors per item. An item that sells 1 and was forecast 3 counts as 200%, and an item with zero sales cannot be computed. The score is ruled by items that do not matter, and it favours forecasts that are too low.', fix: 'Use <b>WAPE</b> at the level where the decision is made, and always show <b>bias</b> next to it. A WAPE of 20% with zero bias is noise. The same WAPE with +20% bias is a warehouse filling up.' },
    { trap: 'Comparing this December with last December by date', why: 'Weekends move. Retail calendars fix this with whole weeks, but in a 53-week year everything after it is shifted by one week.', fix: 'Join on a <b>calendar table</b> with fiscal year, period, week and a “comparable week last year” column. Restate the comparison after a 53-week year. Never compute fiscal weeks in application code scattered across services.' },
    { trap: 'Treating supplier money as extra income', why: 'Rebates and allowances are usually a <b>reduction of the cost of the goods</b>, and part of it belongs to stock not yet sold. Booking a yearly rebate in the month the cheque arrives makes margins jump for no reason.', fix: 'Model each agreement: basis, rate, threshold, period, evidence. Accrue as purchases happen when the threshold is probable, spread it over the goods, and let finance decide the cases where the retailer performs a real, separate service such as paid advertising.' },
    { trap: 'Letting everyone adjust the forecast', why: 'Sales adds hope, finance adds the target, and the planner adds caution. The final number belongs to nobody. Studies of real companies often find that many manual changes make forecasts worse.', fix: 'Keep each version: naive, model, after planner, after meeting. Compute <b>forecast value added</b> per step. Allow overrides with a reason code (“shop next door closed”) and review small overrides hardest, since they rarely add anything.' },
    { trap: 'Sending the whole launch to stores on day one', why: 'Forecasts per store are far less certain than the total. What is already in the wrong store costs time and freight to move.', fix: 'Send a first wave and <b>hold back</b> a share in the distribution centre. After two or three days the real pattern is visible, and the reserve follows demand.' },
    { trap: 'Waiting too long to mark down', why: 'The money spent on the goods is gone either way. What counts is what they can still bring in. Demand for old models falls each week, so a late 50% often earns less than an early 20%.', fix: 'Track sell-through against a curve per item from the first weeks. Act on the gap: move, promote, then mark down in steps. Agree the exit plan, including the supplier’s part, <b>before</b> buying.' }
  ],
  scenarios: [
    { title: 'The replenishment system slowly stops ordering a good product', symptom: 'A charger’s weekly forecast falls from 70 to 30 in two months. Stores say customers ask for it every day.', diagnose: 'The stock history shows it was out of stock three to four days in each week. Sales per day <b>with</b> stock are steady at 10.', cause: 'A small delivery caused the first gap. The model learned the lower sales as lower demand, ordered less, and made the next gap longer. It is a feedback loop.', fix: 'Exclude or correct days without stock, raise the forecast to the rate on available days, and send a catch-up order. Add a monitor: items whose forecast falls while their out-of-stock days rise.', fixCode: `-- demand rate on days when the item could be bought, against the naive average
SELECT sku, store_id,
       sum(units) / 28.0                                                      AS naive_per_day,
       sum(units) FILTER (WHERE opening_stock > 0)::numeric
         / nullif(count(*) FILTER (WHERE opening_stock > 0), 0)               AS rate_when_available,
       count(*) FILTER (WHERE opening_stock <= 0)                             AS days_out
FROM daily_position
WHERE day >= current_date - 28
GROUP BY sku, store_id
HAVING count(*) FILTER (WHERE opening_stock <= 0) >= 5
ORDER BY days_out DESC;`, lang: 'sql' },
    { title: 'A supplier lowers its price, and the claim is rejected', symptom: 'The wholesale price of a phone drops by 50.00. The retailer claims 1,150 units. The supplier accepts 800. The difference is 17,500.', cause: 'The contract covers units <b>in stock and unsold on the effective date</b>, received within the last 60 days, proved by serial number. The claim was built from the on-hand quantity three days later and included demo units and older stock.', fix: 'Take a serial-level stock snapshot at the effective instant, automatically, when a price change is announced. Build the claim by query from contract terms, submit within the deadline, and track it as a receivable: claimed, accepted, disputed, credited. Lower the inventory cost only by the agreed amount. The 60 days are an example, since each contract sets its own rules.' },
    { title: 'Invoices pile up unpaid and suppliers stop shipping', symptom: 'A third of invoices sit in “match exception”. Two suppliers put the account on credit hold before the season.', cause: 'The match demanded exact equality. Rounding of one cent, freight on a separate line and a receipt posted a day late all stopped the payment. A person had to clear each one.', fix: 'Add <b>tolerances</b> per supplier and category (for example 1% or 5.00 per line, whichever is smaller), re-run the match when a late receipt arrives, and pay the undisputed lines while the rest waits. Rank exceptions by value and due date. Look for the pattern: most exceptions come from a few causes such as pack size or an outdated price list.' },
    { title: 'The new model “beats forecast” and total profit falls', symptom: 'A new phone sells 12,000 in eight weeks against a plan of 10,000. Everyone celebrates. Then the previous model is left with 6,000 units.', cause: 'The launch was planned alone. About 5,000 buyers of the new phone would have bought the old one. Orders for the old model were not reduced, and its markdown came six weeks late.', fix: 'Plan a launch as a <b>transition</b>: the new item’s forecast by analogy with earlier launches, minus the sales it takes from named items. Set a last-order date for the old model, a markdown start tied to the launch, and ask for price protection on what remains. Report the family total and not only the new SKU.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A department plans sales of 500,000 and markdowns of 40,000 for the month. It opens with stock of 850,000 and wants to close with 900,000. Orders worth 380,000 are already due to arrive. All at retail value, and the initial markup is 45% of retail. The program prints receipts needed, open-to-buy at retail and open-to-buy at cost. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // all values at retail, for one department and one month
        BigDecimal plannedSales = new BigDecimal("500000"), plannedMarkdowns = new BigDecimal("40000");
        BigDecimal openingStock = new BigDecimal("850000"), plannedClosingStock = new BigDecimal("900000");
        BigDecimal onOrder = new BigDecimal("380000");                 // due to arrive this month
        BigDecimal initialMarkup = new BigDecimal("0.45");             // share of retail

        BigDecimal needed = plannedSales.add(plannedMarkdowns).add(plannedClosingStock).subtract(openingStock);
        BigDecimal otbRetail = needed.subtract(onOrder);
        BigDecimal otbCost = otbRetail.multiply(BigDecimal.ONE.subtract(initialMarkup)).setScale(0, RoundingMode.HALF_UP);
        System.out.println(needed + " " + otbRetail + " " + otbCost);
    }
}`, run: true, expect: '590000 210000 115500', options: ['590000 210000 94500', '510000 130000 71500', '590000 210000 115500', '550000 170000 93500'], answer: 2, explain: 'Stock must cover sales, markdowns and the closing level: 500 + 40 + 900 − 850 = <b>590</b> thousand of receipts. 380 is already ordered, so <b>210,000</b> is open. At a 45% markup, cost is 55% of retail: <b>115,500</b>. Markdowns use up retail value just as sales do, which is why they are in the formula. Forgetting them gives 550,000, and 40,000 too little to buy with.' },
    { kind: 'predict', q: 'A seasonal case sells for 40, costs 19, and leftovers bring 10. Demand is 80, 100, 120, 140 or 160 with the probabilities in the code. The program prints the critical ratio, the best order, its expected profit, and the expected profit of ordering 120. What does it print?', code: `import java.util.Locale;

public class Main {
    static final int[] DEMAND = {80, 100, 120, 140, 160};
    static final double[] PROB = {0.10, 0.20, 0.30, 0.25, 0.15};
    static final double PRICE = 40, COST = 19, SALVAGE = 10;

    static double expectedProfit(int order) {
        double total = 0;
        for (int i = 0; i < DEMAND.length; i++) {
            int sold = Math.min(order, DEMAND[i]);
            total += PROB[i] * (sold * PRICE + (order - sold) * SALVAGE - order * COST);
        }
        return total;
    }
    public static void main(String[] a) {
        double under = PRICE - COST, over = COST - SALVAGE;
        double ratio = under / (under + over), cumulative = 0;
        int order = 0;
        for (int i = 0; i < DEMAND.length; i++) {
            cumulative += PROB[i];
            if (cumulative >= ratio) { order = DEMAND[i]; break; }
        }
        System.out.printf(Locale.ROOT, "%.2f %d %.0f %.0f%n", ratio, order, expectedProfit(order), expectedProfit(120));
    }
}`, run: true, expect: '0.70 140 2340 2280', options: ['0.70 140 2340 2280', '0.53 120 2280 2280', '0.70 120 2280 2280', '0.30 100 2010 2280'], answer: 0, explain: 'One short costs 40 − 19 = 21, one over costs 19 − 10 = 9. Ratio 21 ÷ 30 = <b>0.70</b>. Cumulative probability is 0.10, 0.30, 0.60, <b>0.85</b>, so 140 is the first quantity that reaches 0.70. Expected profit is <b>2,340</b> against 2,280 at 120. The average demand is only 123: when being short is dearer, the best order lies above the average, and leftovers in most years are part of a good plan.' },
    { kind: 'predict', q: 'Five products, three forecasts: last week’s sales (naive), a statistical model, and the model after a planning meeting. For each the program prints WAPE and bias. What does it print?', code: `import java.util.Locale;

public class Main {
    static final int[] ACTUAL = {100, 80, 120, 60, 140};

    static String score(int[] forecast) {
        int error = 0, net = 0, total = 0;
        for (int i = 0; i < ACTUAL.length; i++) {
            error += Math.abs(forecast[i] - ACTUAL[i]);
            net += forecast[i] - ACTUAL[i];            // positive = over-forecast
            total += ACTUAL[i];
        }
        return String.format(Locale.ROOT, "%.0f%%/%+.0f%%", 100.0 * error / total, 100.0 * net / total);
    }
    public static void main(String[] a) {
        int[] naive    = {120, 100, 80, 120, 60};      // last week's sales
        int[] model    = {110, 70, 115, 75, 130};
        int[] adjusted = {130, 85, 130, 90, 145};      // after the planning meeting
        System.out.println(score(naive) + " " + score(model) + " " + score(adjusted));
    }
}`, run: true, expect: '44%/-4% 10%/+0% 16%/+16%', options: ['44%/-4% 10%/+0% 10%/+16%', '44%/-4% 10%/+0% 16%/+16%', '44%/+4% 10%/+10% 16%/-16%', '40%/-4% 12%/+0% 18%/+16%'], answer: 1, explain: 'Total sales are 500. Naive: errors of 220 = <b>44%</b>, net −20 = −4%. Model: errors of 50 = <b>10%</b>, net 0. After the meeting: errors of 80 = <b>16%</b>, all upward. Forecast value added: the model added 34 points, and the meeting took 6 away. When WAPE equals bias, every single error points the same way. That is optimism, not noise.' },
    { kind: 'predict', q: 'An invoice has three lines. A line is held if more was invoiced than received, or if the price is more than 1% above the order. The program prints the result per line and the amount payable. What does it print?', code: `import java.math.BigDecimal;

public class Main {
    record Line(String sku, int ordered, int received, int invoiced, BigDecimal poPrice, BigDecimal invPrice) {}

    static final BigDecimal PRICE_TOLERANCE = new BigDecimal("0.01");      // 1% of the PO price

    static String match(Line l) {
        if (l.invoiced() > l.received()) return "HOLD_QTY";
        BigDecimal limit = l.poPrice().multiply(BigDecimal.ONE.add(PRICE_TOLERANCE));
        return l.invPrice().compareTo(limit) > 0 ? "HOLD_PRICE" : "PAY";
    }
    public static void main(String[] a) {
        Line[] invoice = {
            new Line("CASE",  500, 480, 500, new BigDecimal("9.00"),  new BigDecimal("9.00")),
            new Line("CABLE", 300, 300, 300, new BigDecimal("4.00"),  new BigDecimal("4.03")),
            new Line("STAND", 200, 200, 200, new BigDecimal("12.00"), new BigDecimal("12.60"))};
        BigDecimal payable = BigDecimal.ZERO;
        StringBuilder out = new StringBuilder();
        for (Line l : invoice) {
            String r = match(l);
            out.append(r).append(' ');
            if (r.equals("PAY")) payable = payable.add(l.invPrice().multiply(BigDecimal.valueOf(l.invoiced())));
        }
        System.out.println(out + payable.toString());
    }
}`, run: true, expect: 'HOLD_QTY PAY HOLD_PRICE 1209.00', options: ['PAY PAY PAY 8229.00', 'HOLD_QTY HOLD_PRICE HOLD_PRICE 0.00', 'HOLD_QTY PAY HOLD_PRICE 1200.00', 'HOLD_QTY PAY HOLD_PRICE 1209.00'], answer: 3, explain: 'Cases: 500 invoiced, 480 received → <b>HOLD_QTY</b>. Cables: 4.03 against a limit of 4.04 → <b>PAY</b> 300 × 4.03 = <b>1,209.00</b>. Stands: 12.60 against 12.12 → <b>HOLD_PRICE</b>. Paying the line in tolerance keeps the supplier happy while the others are cleared. Many retailers go further: they pay the 480 received and raise a debit note for the 20 missing.' },
    { kind: 'predict', q: 'The US retail year ends on the Saturday nearest to 31 January. The program prints the first day of fiscal 2026, its last day, and which fiscal years from 2020 to 2030 have 53 weeks. What does it print?', code: `import java.time.*;
import java.time.temporal.*;
import java.util.*;

public class Main {
    /** The fiscal year ends on the Saturday nearest to 31 January of the following calendar year. */
    static LocalDate yearEnd(int fiscalYear) {
        LocalDate jan31 = LocalDate.of(fiscalYear + 1, 1, 31);
        LocalDate before = jan31.with(TemporalAdjusters.previousOrSame(DayOfWeek.SATURDAY));
        LocalDate after = jan31.with(TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY));
        return ChronoUnit.DAYS.between(before, jan31) <= ChronoUnit.DAYS.between(jan31, after) ? before : after;
    }
    public static void main(String[] a) {
        List<Integer> longYears = new ArrayList<>();
        for (int fy = 2020; fy <= 2030; fy++) {
            LocalDate start = yearEnd(fy - 1).plusDays(1);
            if (ChronoUnit.WEEKS.between(start, yearEnd(fy).plusDays(1)) == 53) longYears.add(fy);
        }
        System.out.println(yearEnd(2025).plusDays(1) + " " + yearEnd(2026) + " " + longYears);
    }
}`, run: true, expect: '2026-02-01 2027-01-30 [2023, 2028]', options: ['2026-02-01 2027-01-30 [2023, 2028]', '2026-01-01 2026-12-31 [2024, 2028]', '2026-02-01 2027-01-31 [2020, 2026]', '2026-01-31 2027-01-30 [2023, 2029]'], answer: 0, explain: 'Fiscal 2026 runs from Sunday <b>1 February 2026</b> to Saturday <b>30 January 2027</b>. 52 weeks are 364 days, so the end drifts one or two days earlier each year until a 53rd week repairs it: <b>2023 and 2028</b>. In the 53-week year total sales look about 2% better only because of an extra week, and the year after needs a restated comparison. Individual companies may use other year ends.' },
    { kind: 'concept', q: 'An item sold 40 units from Monday to Thursday and was then out of stock until Sunday. What is a sensible estimate of the week’s demand, before looking at weekend patterns?', options: ['40, because that is what was sold', '0 for the missing days, so 40', 'About 70: 10 a day on available days × 7, and more if weekends are usually stronger', 'It cannot be estimated'], answer: 2, explain: 'Four available days sold 10 each. Seven days at that rate make <b>70</b>. If weekend days usually sell more, use the item’s or the category’s weekday profile. The estimate has an error, but 40 has a known error in a known direction, and the ordering system repeats it.' },
    { kind: 'concept', q: 'A regional forecast says 1,000 units. The forecasts of its stores add up to 1,180. What should the planner do?', options: ['Use whichever is higher', 'Reconcile them so the levels add up, trusting each level in proportion to its past accuracy, and then use one consistent set', 'Use the store numbers for stores and the regional number for buying', 'Scale every store by 1,000 ÷ 1,180 and never look at it again'], answer: 1, explain: 'If buying uses 1,000 and allocation uses 1,180, the plans contradict each other by 180 units. High levels are smoother and catch trend and season well, and low levels know local patterns. <b>Reconciliation</b> combines them so the parts always equal the whole. Plain top-down scaling is the simple form. It is acceptable as a start, but it hides that a few stores may be the source of the gap.' },
    { kind: 'concept', q: '600 units are left with six weeks to go. At 40.00 they sell 60 a week. At 30.00 they are expected to sell 102 a week. Leftovers are worth 8.00. What is better?', options: ['Keep 40.00: 16,320 against 18,000', 'Mark down now: about 18,000 against 16,320', 'Both give the same result', 'Mark down only if 30.00 is above cost'], answer: 1, explain: 'Full price: 360 × 40 + 240 × 8 = 14,400 + 1,920 = <b>16,320</b>. Marked down: all 600 at 30 = <b>18,000</b>. The original cost does not enter, because it is already spent. The result depends on the lift estimate: if fewer than about 524 units sell at 30.00, the markdown loses, so test it in some stores first when there is time.' }
  ],
  interview: [
    { q: 'Explain the merchandise planning cycle from strategy to clearance.', a: '<ol><li><b>Financial plan</b> per department and period: sales, gross margin, markdowns, stock, turn.</li><li><b>Assortment plan</b>: number of choices per category and price level, store clusters, planogram space.</li><li><b>Buy plan</b>: quantities per item, controlled by open-to-buy.</li><li><b>Purchase orders</b> with dates, prices and terms.</li><li><b>Allocation and replenishment</b> to stores.</li><li><b>In-season management</b>: compare each week with plan, reorder, cancel, move, promote.</li><li><b>Exit</b>: markdown, return to vendor, liquidate, and write down what was learned.</li></ol><p>Two directions meet: money top-down (“electronics gets 40 million”) and units bottom-up (“this case needs 3,000”). Much of the work is making the two agree. That is why every plan needs a version and an owner per level.</p>', lvl: 'core' },
    { q: 'What is open-to-buy, and how would you build it as a service?', a: '<p>The remaining budget for receipts: <code>planned sales + planned markdowns + planned closing stock − opening stock − on order</code>. Worked: 500 + 40 + 900 − 850 − 380 = 210 thousand at retail. At a 45% markup that is 115.5 thousand at cost.</p><p>As a service: plan rows by department and period with versions; <b>commitments</b> from purchase orders in the period of expected receipt; actual receipts, sales and markdowns from events. Placing a PO checks and consumes OTB in one transaction. A delivery that slips to next month moves the commitment too, which can turn next month negative without anybody ordering anything. Overrides are allowed with approval and a reason.</p>', fu: 'Retail value or cost? Many retailers plan at retail value because sales and markdowns are in retail terms. State the basis on every number, and never add the two.', lvl: 'core' },
    { q: 'How do you decide which stores get which products?', a: '<p><b>Clustering</b>: group stores that behave alike by size, customer mix, climate and, best of all, by what they actually sell (share of sales per category). Give each cluster an assortment, and allow a few local additions. A planogram turns it into positions, facings and a minimum display stock.</p><p>Choosing the products: rank by contribution, and then ask about <b>substitution</b>. If two cases are nearly the same, removing one loses little, because buyers take the other. If a rare adapter is the only one that fits a device, removing it loses the sale and perhaps the customer. So “cut the slowest 20%” is a poor rule by itself. For an engineer, assortment is dated data: item, cluster, from, to, role (core, seasonal, test), and it drives which store may be replenished.</p>', lvl: 'core' },
    { q: 'What goes into landed cost? Work an example.', a: '<p>1,000 cases at 9.00 from an overseas supplier: goods 9,000, freight 600, insurance 40, customs broker 110, duty at an assumed 5%.</p><p>The duty base differs by country. The US generally uses the price <b>without</b> international freight and insurance: 5% of 9,000 = 450, total <b>10,200, or 10.20 each</b>. The EU generally includes transport to its border: 5% of 9,640 = 482, total 10,232. A buyer who compares 9.00 with a local offer of 10.00 may choose the dearer one.</p><p>Who pays which part follows from the <b>Incoterm</b> on the order, see <a href="log-inland-customs-warehouse.html">Inland, customs &amp; warehousing</a> for all eleven rules and <a href="sanc-shipping-trade.html">Shipping &amp; trade</a> for the compliance side. Tariff rates have changed often recently, so keep the rate in a table by HS code, origin and date, and store estimated and actual cost per receipt with the difference posted as a variance.</p>', lvl: 'deep' },
    { q: 'How do suppliers fund a retailer, and how should systems track it?', a: '<ul><li><b>Off-invoice</b>: lower price on the invoice.</li><li><b>Volume rebate</b>: for example 2% if yearly purchases reach 1,000,000. At 1,200,000 that is 24,000.</li><li><b>Co-op advertising</b>: a share of advertising cost, against proof.</li><li><b>Markdown money</b>: help to clear slow items.</li><li><b>Price protection</b>: credit for stock on hand when the wholesale price falls. 800 phones × 50.00 = 40,000.</li><li><b>Promotion funding</b>: an amount per unit sold in a campaign, paid from sales data.</li></ul><p>Under US GAAP the starting point is that such money reduces the cost of the goods. The main exception is payment for a <b>distinct service</b> at a fair price. Systems need: the agreement with terms and dates, an accrual engine fed by purchases or sales, a claim with evidence, settlement as a credit note or deduction, and ageing. Unclaimed funding is a classic hidden loss, because nobody notices money that was never requested.</p>', lvl: 'deep' },
    { q: 'Walk through the three-way match and its exceptions.', a: '<p>Purchase order (what we agreed), receipt (what arrived), invoice (what they ask). Match per line on quantity and price, within tolerances. Results: <b>pay</b>, <b>hold for quantity</b>, <b>hold for price</b>, or <b>no order found</b>.</p><p>Details that make it hard: one PO with many receipts and many invoices, units against cases of ten, freight and tax lines, an invoice that arrives before the goods, returns to the supplier, credit notes, and duplicates (the same invoice number with a dash). So match against <b>cumulative</b> received and invoiced quantities per PO line, and make supplier + normalised invoice number unique.</p><p>Goods received and not yet invoiced are a real debt: they sit in an accrual account, often called GR/IR, and old balances there are the first place to look for errors. Payment terms such as <b>2/10 net 30</b> mean 2% off if paid within 10 days. For 20 days of waiting that is about 37% a year, so a slow match costs real money.</p>', fu: 'Where does fraud hide? In invoices without an order, in changed bank details, and in prices just inside the tolerance. Separate the people who order, receive and pay, and confirm new bank details through a known contact.', lvl: 'core' },
    { q: 'What are chargebacks to vendors?', a: 'Deductions from a supplier’s payment for breaking delivery rules: late or incomplete delivery (OTIF, on time in full), missing or wrong advance ship notice, wrong labels, wrong carton size. They pay for the extra work and push for discipline. Not to be confused with card chargebacks or commission chargebacks. To be fair and enforceable, each deduction needs the rule and its version, the measured fact (appointment time, scan time), the evidence, a dispute window and an outcome. Suppliers dispute many of them, and disputed amounts must not be booked as certain income. If one rule produces most of the deductions, the rule or the retailer’s own dock may be the problem.', lvl: 'core' },
    { q: 'How do you build a demand forecast for thousands of SKUs and hundreds of stores?', a: '<p>Think in layers. <b>Baseline</b>: normal weekly sales, cleaned of promotions and empty shelves. <b>Season</b>: an index per week, learned at category level because single items are too noisy. <b>Events</b>: promotion lift, holidays, price. Example: 100 × 1.3 × 1.6 = 208.</p><p>Models: start with a seasonal naive forecast, since everything must beat it. Exponential smoothing works for stable items. One gradient-boosted model or neural network trained <b>across all items</b> uses price, promotion, calendar, age and attributes, and handles short histories better. Slow sellers (mostly zeros) need intermittent-demand methods or a count distribution.</p><p>Output quantiles, reconcile the levels, and use rolling backtests that respect the <b>lead time</b>: if goods take eight weeks, accuracy one week ahead is irrelevant. Only use inputs known at that moment. A future promotion is known only if it was planned.</p>', fu: 'Which metric for quantiles? Pinball loss. For the 90% quantile with a forecast of 100: actual 120 costs 0.9 × 20 = 18, actual 80 costs 0.1 × 20 = 2. The average over many cases rewards an honest range.', lvl: 'deep' },
    { q: 'How do you forecast a product that has never been sold?', a: '<p>By <b>analogue</b>. Choose earlier launches that are similar in price, brand, category and season. Scale their curves to a common shape: share of eight-week sales by week, say 30, 18, 13, 11, 9, 7, 6, 6%. Then set the level from what is known: installed base due for upgrade, pre-orders, price change, marketing. With 10,000 expected, week one is 3,000.</p><p>Correct the analogues first: if the last launch was limited by supply, its week-one sales show <b>supply</b>, not demand. Add the cannibalisation of older items. Give a wide range and update fast. After pre-orders and three days of sales the new item’s own data is better than any analogue, so the plan should have <b>decision points</b> (second order, reallocation) on those dates.</p><p>An LLM can help find and explain analogues from descriptions. It should not be the source of the number.</p>', lvl: 'deep' },
    { q: 'Explain the newsvendor model and when it applies.', a: '<p>One order, uncertain demand, one selling period. Cu = profit lost per unit short, Co = loss per unit left over. Order the quantity whose probability of covering demand is <b>Cu ÷ (Cu + Co)</b>.</p><p>Worked: price 40, cost 19, salvage 10. Cu = 21, Co = 9, ratio 0.70. If demand is roughly normal with mean 1,000 and standard deviation 200, the 70% point is 1,000 + 0.524 × 200 ≈ <b>1,105</b>. If the supplier takes leftovers back at 16, Co is 3, the ratio is 0.875 and the order rises to about 1,230. That is how return rights and price protection make retailers buy more.</p><p>It fits seasonal goods, launches and last orders of an old model. It does not fit items reordered weekly, where unsold stock simply waits: use reorder points. Adjust Cu if a shortage also loses the customer or the accessories sold with the phone, and lower it if buyers will wait.</p>', lvl: 'deep' },
    { q: 'Allocate 3,000 launch phones to stores that would sell 5,000. How?', a: '<p>First the goal: most units sold, fair treatment, or serving loyal customers? Then the constraints: pre-orders are promises and come first, each store needs a minimum for display and credibility, cartons hold whole packs, and dealers may have contracts.</p><p>A sound recipe: serve pre-orders, give the minimum, share the first wave by <b>expected demand</b> rather than last year’s total sales, and hold 20 to 30% centrally. After two days move the reserve to stores with high sell-through, and make store stock visible online so that a unit in the wrong place can still be sold.</p><p>In theory, you give each unit to the store where its chance of being sold is highest, one unit at a time. That is the same marginal rule as the newsvendor, and a greedy loop with a priority queue computes it. Save the inputs and the rule version, since every store manager will ask why.</p>', lvl: 'deep' },
    { q: 'How does markdown optimisation work?', a: '<p>For each item: stock left, weeks left, expected sales at each price, salvage value. Find the price path with the highest total. Constraints: prices only go down, limited steps (20, 30, 50%), signs and labels must be changed by staff, brand or supplier rules.</p><p>The key input is <b>elasticity</b>, the change in units for a change in price. It is hard to learn from history, because items were marked down exactly when they sold badly. Seasonal timing confuses it too. So use tests in groups of stores, share information across similar items, and update after the first week.</p><p>In the EU an announced reduction normally has to refer to the lowest price of the previous 30 days or longer, so repeated short “sales” limit later claims, see <a href="ret-ecommerce-search.html">E-commerce</a>. Report recovered value against a control group, not only sell-through, which a 90% discount also improves.</p>', lvl: 'deep' },
    { q: 'What is forecast value added, and how would you use AI agents in planning?', a: '<p>FVA is the change in accuracy caused by one step, compared with the step before it, beginning with a naive forecast. Example: naive 44% WAPE, model 10%, after the meeting 16%. The model adds 34 points, the meeting destroys 6. Stop steps that keep showing negative value, but judge over enough weeks and items.</p><p>People still know things the model cannot: a competitor closes, a supplier has a strike, a big customer calls. Record these as <b>structured events</b> so that the model can learn from them.</p><p>Agents are useful around the forecast: summarising why an item is on the exception list with the figures linked, reading supplier emails into proposed date changes, drafting a claim from contract terms, comparing scenarios. Keep the calculation in tested services, give the agent read access plus <b>propose</b> rights, cap values, and require a person to release an order. Then measure the agent’s proposals with FVA like everyone else’s.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through web search. I saw <b>search extracts, not the full documents</b>.</p><ul><li><a href="https://nrf.com/resources/4-5-4-calendar" target="_blank" rel="noopener">National Retail Federation: 4-5-4 calendar</a>. The fiscal 2026 dates and the 53-week years 2023 and 2028 also come out of the date calculation on this page.</li><li><a href="https://viewpoint.pwc.com/dt/us/en/pwc/accounting_guides/financial_statement_/financial_statement___18_US/chapter_3_income_sta_US/36_operating_expense_US.html" target="_blank" rel="noopener">PwC on supplier money</a> and <a href="https://dart.deloitte.com/USDART/home/publications/deloitte/industry/retail-distribution/retail-media-networks" target="_blank" rel="noopener">Deloitte on retail media networks</a> (US GAAP, ASC 705-20)</li><li><a href="https://forecasters.org/wp-content/uploads/FVA_A-Reality-Check_Foresight29.pdf" target="_blank" rel="noopener">Forecast value added: a reality check (Foresight)</a> and the <a href="https://blogs.sas.com/content/forecasting/2013/07/01/forecast-value-added-qa-part-4" target="_blank" rel="noopener">SAS forecasting blog</a></li></ul><p>Not checked against a current source: the customs valuation principle (US without, EU with international freight), which is long-standing but has exceptions, so confirm it with a customs specialist. The 5% duty, contract windows, tolerances and all demand figures are invented examples.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Purchase orders and cumulative three-way match (Postgres)', lang: 'sql', code: `CREATE TABLE po_line (
  po_id      text, line_no int, sku text NOT NULL,
  qty        int NOT NULL CHECK (qty > 0),
  unit_cost  numeric(12,4) NOT NULL,
  due_on     date NOT NULL,
  PRIMARY KEY (po_id, line_no)
);
CREATE TABLE receipt_line (
  receipt_id text, po_id text, line_no int, qty int NOT NULL, received_at timestamptz NOT NULL,
  PRIMARY KEY (receipt_id, po_id, line_no),
  FOREIGN KEY (po_id, line_no) REFERENCES po_line
);
CREATE TABLE invoice (
  invoice_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  supplier_id text NOT NULL,
  number_raw  text NOT NULL,
  number_norm text GENERATED ALWAYS AS (upper(regexp_replace(number_raw, '[^A-Za-z0-9]', '', 'g'))) STORED,
  UNIQUE (supplier_id, number_norm)                 -- 'INV-0042' and 'inv 0042' are the same invoice
);
CREATE TABLE invoice_line (
  invoice_id bigint REFERENCES invoice, po_id text, line_no int,
  qty int NOT NULL, unit_cost numeric(12,4) NOT NULL,
  PRIMARY KEY (invoice_id, po_id, line_no),
  FOREIGN KEY (po_id, line_no) REFERENCES po_line
);

-- Compare totals per order line, because one order has many receipts and many invoices.
WITH r AS (SELECT po_id, line_no, sum(qty) AS received FROM receipt_line GROUP BY 1, 2),
     i AS (SELECT po_id, line_no, sum(qty) AS invoiced, max(unit_cost) AS max_cost FROM invoice_line GROUP BY 1, 2)
SELECT p.po_id, p.line_no, p.sku, p.qty AS ordered,
       coalesce(r.received, 0) AS received, coalesce(i.invoiced, 0) AS invoiced,
       CASE
         WHEN i.invoiced IS NULL AND r.received IS NOT NULL     THEN 'ACCRUE'        -- goods here, no invoice yet
         WHEN i.invoiced IS NULL                                THEN 'OPEN'
         WHEN i.invoiced > coalesce(r.received, 0)              THEN 'HOLD_QTY'
         WHEN i.max_cost > p.unit_cost + least(p.unit_cost * 0.01, 5.00 / p.qty) THEN 'HOLD_PRICE'
         ELSE 'PAY'
       END AS result,
       (coalesce(r.received, 0) - coalesce(i.invoiced, 0)) * p.unit_cost AS received_not_invoiced
FROM po_line p LEFT JOIN r USING (po_id, line_no) LEFT JOIN i USING (po_id, line_no)
ORDER BY p.po_id, p.line_no;`, note: 'The price tolerance is 1% or 5.00 per line, whichever is smaller. In a real system it comes from a table per supplier with effective dates.' },
    { title: 'Forecast value added by step (Postgres)', lang: 'sql', code: `CREATE TABLE forecast_version (                      -- never overwrite: every step keeps its own row
  sku text, store_id text, week_start date,
  step        text CHECK (step IN ('NAIVE','MODEL','PLANNER','MEETING')),
  made_on     date NOT NULL,                        -- needed to test at the real lead time
  units       numeric(12,2) NOT NULL,
  reason_code text,
  PRIMARY KEY (sku, store_id, week_start, step)
);
CREATE TABLE demand_actual (
  sku text, store_id text, week_start date,
  units_sold int NOT NULL, days_out_of_stock int NOT NULL,
  PRIMARY KEY (sku, store_id, week_start)
);

WITH scored AS (
  SELECT f.step, f.units, a.units_sold
  FROM forecast_version f JOIN demand_actual a USING (sku, store_id, week_start)
  WHERE a.days_out_of_stock = 0                     -- do not punish a forecast for an empty shelf
    AND f.made_on <= f.week_start - 56              -- accuracy eight weeks ahead, when the order was placed
), per_step AS (
  SELECT step,
         sum(abs(units - units_sold)) / nullif(sum(units_sold), 0) AS wape,
         sum(units - units_sold)      / nullif(sum(units_sold), 0) AS bias
  FROM scored GROUP BY step
)
SELECT step, round(100 * wape, 1) AS wape_pct, round(100 * bias, 1) AS bias_pct,
       round(100 * (lag(wape) OVER w - wape), 1) AS value_added_points     -- negative: this step made it worse
FROM per_step
WINDOW w AS (ORDER BY array_position(ARRAY['NAIVE','MODEL','PLANNER','MEETING'], step))
ORDER BY array_position(ARRAY['NAIVE','MODEL','PLANNER','MEETING'], step);` },
    { title: 'Allocating a scarce launch, unit by unit (Java)', lang: 'java', code: `import java.util.*;

/** Demand per store as a normal approximation: good enough for launch quantities. */
record StoreDemand(String storeId, double mean, double sd, int preOrders, int displayMinimum) {}

record LaunchPlan(Map<String, Integer> firstWave, int heldBack, String ruleVersion) {}

final class LaunchAllocator {
    private static final String RULE = "marginal-v1";

    LaunchPlan allocate(List<StoreDemand> stores, int supply, double holdBackShare) {
        Map<String, Integer> given = new LinkedHashMap<>();
        int left = supply;
        for (StoreDemand s : stores) {                                   // promises first
            int n = Math.min(left, s.preOrders());
            given.put(s.storeId(), n);
            left -= n;
        }
        int reserve = (int) Math.floor(left * holdBackShare);
        left -= reserve;
        for (StoreDemand s : stores) {                                   // then something to show
            int n = Math.min(left, Math.max(0, s.displayMinimum() - given.get(s.storeId())));
            given.merge(s.storeId(), n, Integer::sum);
            left -= n;
        }
        // Each further unit goes where it is most likely to be sold.
        record Next(StoreDemand store, double chance) {}
        PriorityQueue<Next> queue = new PriorityQueue<>(Comparator.comparingDouble(Next::chance).reversed()
            .thenComparing(n -> n.store().storeId()));                   // same input, same plan
        for (StoreDemand s : stores) queue.add(new Next(s, chanceAbove(s, given.get(s.storeId()))));
        while (left > 0 && !queue.isEmpty()) {
            StoreDemand s = queue.poll().store();
            int now = given.merge(s.storeId(), 1, Integer::sum);
            left--;
            queue.add(new Next(s, chanceAbove(s, now)));
        }
        return new LaunchPlan(given, reserve, RULE);
    }
    /** P(demand > units), logistic approximation of the normal distribution. */
    private static double chanceAbove(StoreDemand s, int units) {
        double z = (units + 0.5 - s.mean()) / Math.max(1e-9, s.sd());
        return 1 / (1 + Math.exp(1.702 * z));
    }
}`, note: 'Two stores with the same average but different uncertainty get different quantities. The reserve is released after the first days with the same method and updated means.' }
  ]
});
