IA.register({
  track: 'domain',
  slug: 'ret-pricing-promotions',
  title: 'Pricing, promotions & sales compensation',
  tagline: 'A price is a <b>dated fact</b> per product, channel and region. A promotion is a <b>rule</b>: if these conditions hold, give this benefit. Sales compensation is a second set of rules that pays the people who sold. All three need the same engineering: <b>effective dates</b>, deterministic evaluation, exact money arithmetic and an <b>audit trail</b> that explains every cent.',
  tldr: {
    problem: 'A customer is charged a price nobody can explain. A coupon stacks with a staff discount and the phone sells below cost. A “buy one get one” return refunds the full price of the paid item. A seller is paid for lines that were cancelled a week later. Each is a rule that was unclear, undated or unrecorded.',
    model: '<b>Price</b>: looked up from a price book by SKU, channel, region and date. <b>Promotion</b>: eligibility conditions + a benefit + priority + stacking rules; an engine evaluates all candidates and picks the allowed combination, then <b>allocates</b> every discount to order lines. In telecom many promotions are paid as <b>monthly bill credits</b> that stop if the customer leaves. <b>Commission</b>: plan rules applied to sale events, with <b>clawbacks</b> when the sale does not last.',
    hook: 'For any amount on a receipt or a commission statement ask: which <b>rule version</b> produced it, from which <b>inputs</b>, in which <b>order</b>, and can you replay it and get the same cent?',
    facts: [
      { v: '3.34 + 3.33 + 3.33', l: 'the penny problem: 10.00 off spread over three equal lines; rounding each share to 3.33 loses one cent' },
      { v: '24 or 36', l: 'months over which US operators commonly spread a device promotion as bill credits; leaving early forfeits the rest' },
      { v: 'MAP', l: 'minimum advertised price: a supplier policy that limits the price a reseller may advertise, not the price it may charge' }
    ]
  },
  intro: {
    what: 'Pricing decides what each product costs the customer today in each channel. Promotions change that price for a time to attract customers, move stock or reward loyalty. Sales compensation pays store staff and dealers for what they sell. In a phone store these meet in one transaction: a device at a list price, a trade-in offer paid over two years, an accessory discount, and a commission for the associate.',
    analogy: { icon: '🧮', title: 'A tax return for every basket', text: 'A tax return applies many rules to one set of facts: allowances, thresholds, things that cannot be combined, a fixed order of calculation. Two officers must reach the same result, and years later you must be able to show how. A promotion engine does this for every cart in milliseconds, and a commission engine does it again for the seller.' },
    steps: [
      { t: 'Set the base price', d: 'Each SKU has a list price (MSRP) and a regular selling price per channel and region, valid from a date. Clearance prices mark down old stock.' },
      { t: 'Define promotions', d: 'Marketing writes offers: who qualifies, on what, what they get, from when to when, and whether the offer can combine with others.' },
      { t: 'Evaluate the cart', d: 'The engine finds every promotion whose conditions the cart meets, resolves conflicts by priority and exclusivity, and chooses the best allowed combination.' },
      { t: 'Allocate', d: 'Each discount is split across the lines it applies to, to the cent. Tax, returns and split shipments all need the per-line amount.' },
      { t: 'Record why', d: 'The order stores which promotion and version applied to which line and for how much. Bill-credit promotions create a schedule in billing.' },
      { t: 'Pay the seller', d: 'The sale event feeds the commission engine: credit to the associate or dealer under the plan valid that day, reversed later if the customer cancels inside the clawback window.' }
    ],
    widget: 'ret-pricing-promotions-intro',
    terms: [
      ['MSRP / list price', 'The manufacturer’s suggested retail price. The reference price that discounts are quoted against.'],
      ['price book', 'A set of prices for a channel or region, each with valid-from and valid-to dates.'],
      ['BOGO', 'Buy one, get one (free or at a discount).'],
      ['stacking', 'Applying more than one promotion to the same item. Rules say which may combine.'],
      ['bill credit', 'A promotion paid as a monthly credit on the service bill instead of money off at the till.'],
      ['spiff', 'A short-term bonus paid to sellers for selling a specific product.'],
      ['residual', 'A recurring commission: a share of the customer’s monthly bill while they stay.'],
      ['clawback', 'Taking back a commission already paid because the sale was cancelled, returned or fraudulent. Also called a chargeback.']
    ]
  },
  visual: {
    title: 'Promotion stacking sandbox',
    caption: 'A cart with a phone, a case and a screen protector. Switch promotions on and off and watch the engine apply them in priority order, allocate each discount to lines and handle the leftover cent. Make the coupon <b>exclusive</b> to see best-deal selection choose between it and the stack. The trade-in offer never touches the till: it becomes 24 monthly bill credits. Below, the same sale feeds a commission calculation with a clawback window.'
  },
  gotchas: [
    { trap: 'Keeping only the order-level discount', why: 'A 30.00 coupon recorded once on the order cannot answer: how much tax per line, what to refund when one item comes back, what each shipment is worth. Recomputing the split later with different rounding gives different cents.', fix: 'Allocate every discount to lines at order time, store the per-line amounts, and use a method whose parts always sum to the whole (largest remainder), in integer cents or <code>BigDecimal</code>.' },
    { trap: 'Stacking by accident', why: 'Each promotion is tested alone. Then a coupon, a staff discount and a clearance price meet on one item and it sells below cost, or even for a negative amount.', fix: 'Stacking is explicit: exclusivity groups, a maximum of one promotion per group, a price floor per line (never below zero, optionally never below cost) and tests on combinations, not only on single offers.' },
    { trap: 'Selling bill credits as “free”', why: 'A phone “free with trade-in” is usually financed at full price with a matching monthly credit for 24 or 36 months. A customer who leaves after ten months owes the remaining instalments and gets no more credits. If staff did not explain it, it becomes a complaint.', fix: 'Model the offer as two schedules: the instalment plan and the credit schedule, linked by a condition (line stays active on an eligible plan). Show both and the early-exit amount at the point of sale. See <a href="tel-devices-credit-fraud.html">Devices, credit &amp; fraud</a>.' },
    { trap: '“Ends on the 31st” with no time zone', why: 'Midnight where? A national web promotion that ends at 23:59 Eastern is still the 30th of the evening in California stores, or already over, depending on how the end was stored.', fix: 'Store start and end as instants with an explicit rule: one national instant, or local store time resolved through the store’s time zone. Put the rule on the promotion, and test the boundaries.' },
    { trap: 'Returning half of a BOGO at full price', why: 'Two cases at 40.00, second one free: the customer paid 40.00. If the return refunds 40.00 for one case, the customer keeps a case for nothing.', fix: 'Allocate the BOGO benefit across both items (20.00 each) at sale time and refund the allocated net price of the returned line. Or state a policy that both must come back. Either way the rule is data on the order, not a guess at return time.' },
    { trap: 'Paying commission on the sale and forgetting the cancellation', why: 'If an activation pays 60.00 on day 0 and nothing happens when the line is cancelled on day 20, sellers are paid for sales that created no value, and some will create them on purpose.', fix: 'Commission is a ledger: credit events and <b>clawback</b> events that reference the original sale. Deactivations, returns and fraud findings inside the window post clawbacks automatically.' },
    { trap: 'Recalculating history with today’s rules', why: 'A commission plan or a promotion changes on the 1st. A recalculation job that loads “the current plan” silently reprices last month’s sales.', fix: 'Rules are <b>versioned and effective-dated</b>. Every result stores the rule version it used. Replays use the version valid at the event’s business date unless a dated correction says otherwise.' }
  ],
  scenarios: [
    { title: 'A coupon meant for accessories takes 50% off phones', symptom: 'On a Saturday morning social media fills with screenshots of flagship phones in carts at half price. Several hundred orders are placed in forty minutes.', diagnose: 'The promotion’s product condition reads “category = ACCESSORIES or its children”. Two days earlier a catalogue clean-up moved the “Devices” node under a new parent that the promotion also matched.', cause: 'Eligibility was defined by a position in a category tree that another team could change. There was no cap on the benefit per order and no alert on discount depth.', fix: 'Switch the promotion off (a kill switch every promotion must have). Decide on the orders by policy and law, not ad hoc. Then: bind eligibility to explicit product sets or tags with their own versioning, add caps (maximum discount per line and per order, redemption budget), and monitor discount as a percentage of list price by SKU in real time.' },
    { title: 'Order totals differ by one cent between systems', symptom: 'Finance reports thousands of orders where the web shop’s total and the invoice differ by 0.01. Refunds on those orders also leave 0.01 open.', cause: 'The shop spread an order-level discount across lines by rounding each share. The invoicing system recomputed the split with its own rounding and sometimes got a different line carrying the odd cent.', fix: 'One system allocates, once, and sends the per-line discount amounts. Everyone else stores them. Use the largest-remainder method so the parts always sum to the discount. Add a contract test: sum of line discounts = order discount, for random carts.', fixCode: `-- orders whose stored line discounts do not add up to the order discount
SELECT o.order_id, o.order_discount, sum(l.discount_alloc) AS from_lines
FROM sales_order o JOIN order_line l USING (order_id)
GROUP BY o.order_id, o.order_discount
HAVING sum(l.discount_alloc) <> o.order_discount;`, lang: 'sql' },
    { title: 'One store’s add-a-line numbers are too good', symptom: 'A store leads the region on new lines for three months. Then customers call about lines they never ordered, and 40% of the store’s new lines are cancelled within 60 days.', cause: 'A spiff paid 30.00 for every added line, at the time of sale, with no clawback. Some associates added lines to existing accounts without clear consent: a form of cramming.', fix: 'Remove the lines and credit the customers. Change the plan: pay on lines still active after the window, claw back the rest. Require recorded consent for every added line (signature or one-time code sent to the account owner), send a confirmation to the customer, and monitor ratios per seller: early deactivations, lines per account, same-day add and cancel.' },
    { title: 'Commission statements cannot be explained', symptom: 'Dealers dispute their monthly statements. The operator’s team needs days per dispute because the statement shows only totals.', cause: 'The commission run aggregated sales in memory and wrote one row per dealer and product. The inputs and the plan version were not kept.', fix: 'Write one commission entry per sale event and rule, with the plan version, the rate and the amount, and separate entries for adjustments and clawbacks that point at the original. The statement is then a query, every line links to a sale, and a dispute is resolved by reading the entries.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A 50.00 order-level coupon is spread over three lines (799.99, 39.99, 24.99) in proportion to their value, working in cents. The program prints the sum you get by rounding each share separately, then the allocation by the largest-remainder method. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;

public class Main {
    static long[] allocate(long discount, long[] lines) {
        long total = Arrays.stream(lines).sum(), given = 0;
        long[] share = new long[lines.length], remainder = new long[lines.length];
        for (int i = 0; i < lines.length; i++) {
            long numerator = discount * lines[i];
            share[i] = numerator / total;          // round down
            remainder[i] = numerator % total;
            given += share[i];
        }
        for (long left = discount - given; left > 0; left--) {   // hand out the missing cents
            int best = 0;
            for (int i = 1; i < lines.length; i++) if (remainder[i] > remainder[best]) best = i;
            share[best]++;
            remainder[best] = -1;
        }
        return share;
    }
    public static void main(String[] a) {
        long[] lines = {79999, 3999, 2499};
        long discount = 5000, total = Arrays.stream(lines).sum(), naive = 0;
        for (long line : lines)
            naive += BigDecimal.valueOf(discount * line)
                .divide(BigDecimal.valueOf(total), 0, RoundingMode.HALF_UP).longValue();
        System.out.println(naive + " " + Arrays.toString(allocate(discount, lines)));
    }
}`, options: ['5000 [4624, 231, 145]', '4999 [4624, 231, 145]', '4999 [4625, 231, 144]', '5001 [4624, 232, 144]'], answer: 1, run: true, expect: '4999 [4624, 231, 145]', explain: 'The exact shares are 4624.38, 231.16 and 144.46 cents. Rounded one by one they give 4624 + 231 + 144 = <b>4999</b>: a cent of the coupon has vanished. Largest remainder rounds all down (4999) and gives the missing cent to the line with the biggest fraction, the third: <b>[4624, 231, 145]</b>, which sums to exactly 5000.' },
    { kind: 'predict', q: 'Accessories worth 100.00 are in the cart. Promotion A is 20% off, B is a 15.00 coupon; A and B may stack. C is 30% off but exclusive. The program prints the discount from A then B, from B then A, from C alone, and the best deal. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    record Promo(String id, boolean percent, BigDecimal value) {
        BigDecimal apply(BigDecimal price) {
            BigDecimal off = percent
                ? price.multiply(value).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP)
                : value.min(price);
            return price.subtract(off);
        }
    }
    static BigDecimal discount(BigDecimal start, Promo... order) {
        BigDecimal p = start;
        for (Promo promo : order) p = promo.apply(p);
        return start.subtract(p);
    }
    public static void main(String[] a) {
        BigDecimal cart = new BigDecimal("100.00");
        Promo A = new Promo("A", true, new BigDecimal("20"));
        Promo B = new Promo("B", false, new BigDecimal("15.00"));
        Promo C = new Promo("C", true, new BigDecimal("30"));
        BigDecimal ab = discount(cart, A, B), ba = discount(cart, B, A), c = discount(cart, C);
        String best = ab.compareTo(c) >= 0 ? "A+B" : "C";
        System.out.println(ab + " " + ba + " " + c + " " + best);
    }
}`, options: ['35.00 35.00 30.00 A+B', '35.00 32.00 30.00 A+B', '32.00 35.00 30.00 C', '35.00 32.00 30.00 C'], answer: 1, run: true, expect: '35.00 32.00 30.00 A+B', explain: 'A then B: 100 → 80 → 65, discount <b>35.00</b>. B then A: 100 → 85 → 68, discount <b>32.00</b>. The order of application changes the result, so the engine must fix it by priority. C alone gives 30.00. Best-deal selection compares the allowed combinations and picks A+B. A percentage applied after a fixed amount is always worth less to the customer.' },
    { kind: 'predict', q: 'A commission plan pays 10 per activation for the first 20 in a month, 15 for the next 20 and 25 above 40. A seller makes 47 activations. The program prints the commission when each tier’s rate applies only to units in that tier, and when the top rate reached applies to all units. What does it print?', code: `public class Main {
    static final int[] UPTO = {20, 40, Integer.MAX_VALUE};
    static final int[] RATE = {10, 15, 25};

    static int marginal(int units) {
        int pay = 0, from = 0;
        for (int i = 0; i < UPTO.length && units > from; i++) {
            int inTier = Math.min(units, UPTO[i]) - from;
            pay += inTier * RATE[i];
            from = UPTO[i];
        }
        return pay;
    }
    static int retroactive(int units) {
        for (int i = 0; i < UPTO.length; i++) if (units <= UPTO[i]) return units * RATE[i];
        return 0;
    }
    public static void main(String[] a) {
        System.out.println(marginal(47) + " " + retroactive(47));
    }
}`, options: ['675 1175', '1175 675', '705 1175', '675 705'], answer: 0, run: true, expect: '675 1175', explain: 'Marginal tiers: 20 × 10 + 20 × 15 + 7 × 25 = <b>675</b>. A retroactive accelerator pays the top rate on everything: 47 × 25 = <b>1,175</b>. With a retroactive plan the 41st activation is worth 425 on its own (40 × 15 = 600 before, 41 × 25 = 1,025 after). Such cliffs are where sellers push sales across a month end, so the plan type must be explicit in the rules.' },
    { kind: 'predict', q: 'A seller earned 60.00 for each of five activations. Commission is clawed back in full if the line is deactivated within 120 days. The array holds the day each line was deactivated (−1 = still active). What does the program print as earned, clawed back and net?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal perActivation = new BigDecimal("60.00");
        int windowDays = 120;
        int[] deactivatedOnDay = {-1, 45, -1, 150, 119};

        BigDecimal earned = BigDecimal.ZERO, clawback = BigDecimal.ZERO;
        for (int day : deactivatedOnDay) {
            earned = earned.add(perActivation);
            if (day >= 0 && day <= windowDays) clawback = clawback.add(perActivation);
        }
        System.out.println(earned + " " + clawback + " " + earned.subtract(clawback));
    }
}`, options: ['300.00 180.00 120.00', '300.00 60.00 240.00', '300.00 120.00 180.00', '180.00 0.00 180.00'], answer: 2, run: true, expect: '300.00 120.00 180.00', explain: 'Five activations earn 300.00. The lines cancelled on day 45 and day 119 are inside the 120-day window: 2 × 60.00 = <b>120.00</b> clawed back. Day 150 is outside, so that commission stands. Net <b>180.00</b>. The clawbacks are separate ledger entries dated when the deactivation was processed; the original credits are never edited.' },
    { kind: 'concept', q: 'A 720.00 phone is financed over 24 months at 30.00 a month. A trade-in promotion gives 480.00 as 24 bill credits of 20.00. The customer cancels service after 10 months. What happens?', options: ['Nothing; the phone is paid off', 'The customer has received 200.00 in credits, the remaining 280.00 of credits is forfeited, and the remaining 420.00 of instalments becomes due', 'The operator pays the remaining 280.00 as a lump sum', 'The customer must return all credits received'], answer: 1, explain: 'Ten credits of 20.00 = 200.00 received. Fourteen instalments of 30.00 = 420.00 are still owed and typically become due when service ends, and the 14 remaining credits (280.00) stop. An instant discount of 480.00 would have cost the operator the full amount on day one with no reason for the customer to stay. That is why operators prefer bill credits.' },
    { kind: 'concept', q: 'A case normally sells 100 units a week at 40.00 with a cost of 24.00. A 25% promotion lifts sales to 220 units. Is weekly gross profit higher?', options: ['Yes: 220 units is more than double', 'No: profit falls from 1,600 to 1,320; break-even would need 267 units', 'It is the same', 'Cannot be known without the rent'], answer: 1, explain: 'Before: 100 × (40 − 24) = 1,600. During: price 30.00, margin 6.00, 220 × 6 = <b>1,320</b>. To earn 1,600 at 6.00 a unit takes 267 units. A quarter off the price removed five eighths of the unit margin. And part of the extra 120 units are purchases pulled forward from later weeks.' },
    { kind: 'concept', q: 'Two cases at 40.00 are bought under “buy one, get one free”. The customer returns one. With the discount allocated across both lines, what is refunded?', options: ['40.00', '20.00', '0.00', '80.00'], answer: 1, explain: 'The customer paid 40.00 for two, so each line’s net price is 20.00. Returning one refunds <b>20.00</b> and leaves one case bought for 20.00. Refunding 40.00 would give away a free case. Some retailers instead require both to be returned; the order must record which rule applies.' },
    { kind: 'concept', q: 'What are “cramming” and “slamming”, and why does a commission plan designer care?', options: ['Two discount types', 'Cramming is adding charges or services the customer did not authorise; slamming is switching a customer’s provider without consent. Badly designed incentives encourage both', 'Two inventory counting methods', 'Terms for stacking promotions'], answer: 1, explain: 'Both are forms of unauthorised sales and are enforced against by regulators such as the US FCC. Paying per added line or feature at the moment of sale, with no clawback and no consent evidence, rewards exactly this behaviour. Controls: recorded consent, customer confirmations, clawbacks and outlier monitoring.' }
  ],
  interview: [
    { q: 'What kinds of price exist for one product, and how do you model them?', a: '<p><b>List price / MSRP</b> (the reference), <b>regular price</b> per channel or region, <b>promotional price</b> for a period, <b>clearance</b> (a permanent markdown to clear stock), plus cost for margin. Some brands set a <b>MAP</b>, a floor for the advertised price.</p><p>Model: <code>price(sku, price_book, amount, valid_from, valid_to)</code> where a price book belongs to a channel and region. Lookup = the row valid at the order’s pricing time; an exclusion constraint prevents overlapping rows. Prices are never updated in place: a change is a new row with a new start date, so any past order can be re-explained.</p>', lvl: 'core' },
    { q: 'Describe the parts of a promotion and how an engine evaluates a cart.', a: '<p>A promotion has: <b>eligibility conditions</b> (products, quantity or spend threshold, customer segment, channel, dates, coupon code, and in telecom plan tier, new line, port-in, trade-in device), a <b>benefit</b> (% off, amount off, fixed price, free item, bill credit), a <b>priority</b>, <b>stacking rules</b> (exclusive, or combinable within limits) and <b>caps</b> (per customer, per order, total budget).</p><p>Evaluation: collect candidates whose conditions hold → group by what they compete for → apply exclusivity → order by priority → compute benefits on the running price → choose the best allowed combination → allocate to lines → record the result with promotion id and version.</p>', fu: 'Is “best deal” always best for the customer? Usually that is the stated goal, but the business may rank by priority first (for example a funded vendor promotion before the retailer’s own). The rule must be explicit either way.', lvl: 'core' },
    { q: 'How do you split an order-level discount across lines without losing a cent?', a: '<p>Work in the minor unit. For each line compute discount × line value ÷ total value, round <b>down</b>, and remember the remainder. The rounded shares add up to slightly less than the discount. Give the missing cents, one each, to the lines with the largest remainders. The parts now sum exactly to the discount.</p><p>Example: 50.00 over 799.99, 39.99, 24.99 → 46.24, 2.31, 1.45. Store these amounts on the lines. Tax, refunds and per-shipment capture all read them and never recompute.</p>', fu: 'What about a refund of one line later? Refund that line’s stored net amount and stored tax. Nothing is re-rounded, so repeated partial refunds can never exceed what was paid.', lvl: 'core' },
    { q: 'Explain instant discounts versus bill credits in telecom promotions.', a: '<p>An <b>instant discount</b> lowers the price at the till. The cost falls on day one and the customer can leave the next day. A <b>bill credit</b> promotion sells the device at full price on an instalment plan and gives a monthly credit for 24 or 36 months, as long as the line stays active on a qualifying plan. If the customer leaves, the credits stop and the remaining device balance is due.</p><p>So the promotion is a retention tool, and it is a billing object, not a POS discount: an offer enrolment with a schedule, conditions checked every bill cycle and an end reason. Typical variants: trade-in offers, add-a-line, port-in offers, offers tied to a plan tier. See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.</p>', lvl: 'core' },
    { q: 'How would you make promotion evaluation auditable?', a: 'Persist, per order line, an <b>applied promotion</b> record: promotion id and <b>version</b>, the benefit amount, the sequence in which it was applied and the price before and after. Persist also the reasons other candidates lost (not eligible, excluded by a higher priority, capped). Keep promotion definitions immutable per version. With those, “why did this customer pay 612.47?” is a query, and the same cart replayed against the same versions gives the same answer, which is also how you test engine changes: replay yesterday’s orders and diff.', lvl: 'deep' },
    { q: 'What goes wrong with effective dates and time zones in pricing?', a: 'Three classics. A promotion ends “on the 31st” and nobody defined midnight where: store local time, head-office time or UTC. A price change is loaded for “Monday” and web applies it at 00:00 UTC while stores apply it at opening. An order is placed at 23:58, paid at 00:03: which price holds? Fixes: store instants plus an explicit zone policy on each price and promotion; price the cart at a defined <b>pricing time</b> that is stored on the order and honoured for a grace period; distribute changes ahead of time with the activation instant inside; test the boundaries.', lvl: 'deep' },
    { q: 'How do you measure whether a promotion worked?', a: '<p>Compare with a <b>baseline</b>: what would have sold without it. Incremental margin = margin during the promotion − baseline margin − funding cost. A random holdout group gives the cleanest baseline, see <a href="ret-customer-loyalty.html">Customer data &amp; loyalty</a>. Then adjust for <b>cannibalisation</b> (buyers switched from a full-price item), <b>pull-forward</b> (sales taken from the following weeks) and <b>halo</b> (extra items in the same basket, for example cases with a discounted phone).</p><p>Worked: 100 units a week at margin 16.00 = 1,600. At 25% off the margin is 6.00; 220 units make 1,320. The promotion lost money on the item even with 120% more units. In telecom the right measure is different again: lifetime value of the lines gained, less credits and commission.</p>', lvl: 'deep' },
    { q: 'How does sales compensation work in a phone store?', a: '<ul><li><b>Base commission</b> per event: new activation, upgrade, port-in, add-a-line; a percentage of accessory revenue or margin; protection plans.</li><li><b>Tiers and accelerators</b>: the rate rises with volume or quota attainment.</li><li><b>Spiffs</b>: short campaigns on a product.</li><li><b>Team components</b>: store targets, manager overrides.</li><li><b>Clawbacks</b>: if the line is deactivated or the device returned within a window set by the plan, the commission is taken back.</li></ul><p>Dealers are paid by the operator in a similar way: an upfront amount per activation, bonuses, sometimes a <b>residual</b> share of the monthly bill, and chargebacks on early deactivation or fraud. See <a href="ret-how-retail-works.html">How retail works</a>.</p>', lvl: 'core' },
    { q: 'Design a commission system. What are the entities and the invariants?', a: '<p>Inputs are <b>sale events</b> (activation, upgrade, accessory sale, return, deactivation, fraud finding) with the seller, store, dealer and business date. <b>Plans</b> are versioned, effective-dated rule sets assigned to participants. The engine produces <b>commission entries</b>: participant, source event, plan version, rule, amount, type (credit, adjustment, clawback). Statements and payments are aggregations of entries per period.</p><p>Invariants: entries are append-only; one credit per (event, rule, participant), enforced by a unique key so replays do not pay twice; a clawback references the credit it reverses and never exceeds it; recalculation creates adjusting entries rather than editing history. It is the same design as a billing or ledger system because the questions are the same: “why this amount?” and “can you prove it?”</p>', fu: 'How do you handle events that arrive late, after the period was paid? Post them in the open period as adjustments that reference the original period. Never reopen a paid statement.', lvl: 'deep' },
    { q: 'What is incentive gaming and how do you control it?', a: '<p>People optimise what they are paid for. Examples: adding lines or features the customer did not ask for (<b>cramming</b>), switching a customer’s provider without consent (<b>slamming</b>), opening accounts to hit a quota, splitting one sale into several, timing sales around a tier boundary, activating and cancelling.</p><p>Controls: pay on outcomes that last (active after N days), clawbacks, evidence of consent for every line, confirmations sent to the customer, analytics on outliers per seller (early deactivation rate, lines per account, voids and re-rings), separation between selling and approving exceptions, and regular plan reviews for cliffs.</p>', lvl: 'core' },
    { q: 'How should returns interact with promotions and commission?', a: 'A return reverses the returned line at its <b>stored net price and tax</b>. Then conditions are re-checked for what is left: a threshold offer (“spend 100, save 20”) may no longer qualify, so the benefit on the remaining items is recovered or the refund reduced, according to a stated policy. Bundle and BOGO benefits follow their allocation. A returned financed device ends the instalment plan and any bill-credit enrolment tied to it. And the return event posts commission clawbacks for the seller. All of these are driven by one return event consumed by several systems, each idempotent.', lvl: 'deep' },
    { q: 'What incidents have you seen or would you expect around pricing, and what guards would you build?', a: '<p>Expect: a misplaced decimal in a price file; a promotion with no end date; eligibility that widens by accident; unintended stacking; a stale price cache in offline stores; a cent of drift between systems.</p><p>Guards: validation at load (change bigger than X% or below cost needs a second approval), a dry run that replays recent carts through the new rules and reports the difference, caps and floors enforced in the engine, a kill switch per promotion, live monitoring of discount depth and redemption rate, and reconciliations between order, invoice and ledger amounts.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Promotion model and evaluation (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

sealed interface Benefit permits PercentOff, AmountOff, BillCredit {}
record PercentOff(BigDecimal percent) implements Benefit {}
record AmountOff(BigDecimal amount) implements Benefit {}
record BillCredit(BigDecimal total, int months) implements Benefit {}       // goes to billing, not the till

record Promotion(String id, int version, int priority, String exclusivityGroup,   // null group = stackable
                 Set<String> productTags, Instant validFrom, Instant validTo, Benefit benefit) {
    boolean active(Instant pricingTime) {
        return !pricingTime.isBefore(validFrom) && pricingTime.isBefore(validTo);
    }
}
record Line(int no, String sku, Set<String> tags, BigDecimal price) {}
record Applied(int lineNo, String promoId, int promoVersion, int sequence, BigDecimal before, BigDecimal after) {}

final class PromotionEngine {
    /** Applies instant benefits line by line in priority order; one promotion per exclusivity group. */
    List<Applied> evaluate(List<Line> cart, List<Promotion> promotions, Instant pricingTime) {
        List<Promotion> ordered = promotions.stream()
            .filter(p -> p.active(pricingTime))
            .sorted(Comparator.comparingInt(Promotion::priority))
            .toList();
        List<Applied> out = new ArrayList<>();
        for (Line line : cart) {
            BigDecimal price = line.price();
            Set<String> groupsUsed = new HashSet<>();
            int seq = 0;
            for (Promotion p : ordered) {
                if (Collections.disjoint(p.productTags(), line.tags())) continue;
                if (p.exclusivityGroup() != null && !groupsUsed.add(p.exclusivityGroup())) continue;
                BigDecimal after = switch (p.benefit()) {
                    case PercentOff po -> price.subtract(
                        price.multiply(po.percent()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
                    case AmountOff ao -> price.subtract(ao.amount()).max(BigDecimal.ZERO);   // price floor
                    case BillCredit bc -> price;                                             // no change at the till
                };
                out.add(new Applied(line.no(), p.id(), p.version(), ++seq, price, after));
                price = after;
            }
        }
        return out;          // persisted with the order: the audit trail of every discount
    }
}`, note: 'A simplified engine: real ones also evaluate cart-level conditions, caps and best-deal search across exclusive groups. The important parts are here: versioned promotions, a fixed order, a floor, and a stored trace.' },
    { title: 'Effective-dated prices (Postgres)', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE price (
  sku         text NOT NULL,
  price_book  text NOT NULL,                        -- e.g. 'US-RETAIL-STORES', 'US-WEB'
  amount      numeric(10,2) NOT NULL CHECK (amount >= 0),
  kind        text NOT NULL CHECK (kind IN ('REGULAR','CLEARANCE')),
  valid       tstzrange NOT NULL,                   -- [from, to)
  created_by  text NOT NULL,
  approved_by text,
  EXCLUDE USING gist (sku WITH =, price_book WITH =, valid WITH &&)   -- no overlapping prices
);

-- The price of a SKU in a channel at the order's pricing time
SELECT amount, kind
FROM price
WHERE sku = 'CASE-CLEAR' AND price_book = 'US-WEB'
  AND valid @> TIMESTAMPTZ '2026-12-18 14:05:00-05';

-- A price change is a new row, never an update of the amount:
-- close the old range and open the new one in a single transaction.
BEGIN;
UPDATE price SET valid = tstzrange(lower(valid), TIMESTAMPTZ '2026-12-26 00:00-05')
WHERE sku = 'CASE-CLEAR' AND price_book = 'US-WEB' AND upper_inf(valid);
INSERT INTO price (sku, price_book, amount, kind, valid, created_by, approved_by)
VALUES ('CASE-CLEAR', 'US-WEB', 29.99, 'CLEARANCE',
        tstzrange(TIMESTAMPTZ '2026-12-26 00:00-05', NULL), 'pricing.analyst', 'pricing.manager');
COMMIT;`, note: 'The exclusion constraint makes “two prices valid at the same time” impossible. The explicit UTC offset on every boundary answers “midnight where?”.' },
    { title: 'Commission ledger with clawbacks (Postgres)', lang: 'sql', code: `CREATE TABLE commission_entry (
  entry_id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  participant_id  text NOT NULL,                    -- associate or dealer
  sale_event_id   text NOT NULL,                    -- the activation, accessory sale ...
  plan_id         text NOT NULL,
  plan_version    int  NOT NULL,
  rule_code       text NOT NULL,                    -- 'ACTIVATION', 'ACCESSORY_PCT', 'SPIFF_Q4'
  entry_type      text NOT NULL CHECK (entry_type IN ('CREDIT','ADJUSTMENT','CLAWBACK')),
  amount          numeric(12,2) NOT NULL,           -- clawbacks are negative
  reverses_entry  bigint REFERENCES commission_entry,
  period          date NOT NULL,                    -- statement month the entry is paid in
  created_at      timestamptz NOT NULL DEFAULT now()
);
-- a replayed sale event cannot pay twice
CREATE UNIQUE INDEX commission_credit_once
  ON commission_entry (participant_id, sale_event_id, rule_code) WHERE entry_type = 'CREDIT';
-- a credit can be clawed back only once
CREATE UNIQUE INDEX commission_clawback_once
  ON commission_entry (reverses_entry) WHERE entry_type = 'CLAWBACK';

-- Post clawbacks for lines deactivated within 120 days of activation.
INSERT INTO commission_entry (participant_id, sale_event_id, plan_id, plan_version, rule_code,
                              entry_type, amount, reverses_entry, period)
SELECT c.participant_id, c.sale_event_id, c.plan_id, c.plan_version, c.rule_code,
       'CLAWBACK', -c.amount, c.entry_id, date_trunc('month', d.deactivated_at)::date
FROM commission_entry c
JOIN activation a   ON a.sale_event_id = c.sale_event_id
JOIN deactivation d ON d.line_id = a.line_id
WHERE c.entry_type = 'CREDIT' AND c.rule_code = 'ACTIVATION'
  AND d.deactivated_at < a.activated_at + interval '120 days'
ON CONFLICT DO NOTHING;

-- The statement is a query: every line traces to a sale and a plan version.
SELECT period, rule_code, entry_type, count(*) AS entries, sum(amount) AS amount
FROM commission_entry
WHERE participant_id = 'DEALER-0457' AND period = DATE '2026-12-01'
GROUP BY period, rule_code, entry_type ORDER BY rule_code, entry_type;`, note: 'Append-only entries with unique keys give idempotent replays, and clawbacks land in the month they are discovered instead of rewriting a paid statement. The 120 days is an example; the window belongs to the plan version.' }
  ]
});
