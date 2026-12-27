IA.register({
  track: 'domain',
  slug: 'ret-how-retail-works',
  title: 'How retail works',
  tagline: 'A retailer <b>buys</b> goods, <b>holds</b> them and <b>sells</b> them for more. Profit is the <b>gross margin</b> left after rent and labour, and it depends as much on how fast the stock <b>turns</b> as on the price. In a phone store the sale is also an <b>activation</b>, so the store is an acquisition and service channel, not only a shop.',
  tldr: {
    problem: 'Engineers on retail systems see carts, SKUs and store ids but cannot say how the store makes money, why “margin” and “markup” are different numbers, why a dealer store behaves differently from a company store, or which KPI a change will move.',
    model: 'Sales = <b>traffic × conversion × average transaction value</b>. Gross profit = sales × margin %. Store contribution = gross profit − rent − labour − other store costs. Inventory is cash sitting on a shelf, so the second lever is <b>turn</b>: how many times a year the stock is sold and replaced. Channels differ in who owns the stock, who employs the staff and how they are paid.',
    hook: 'For any retail feature ask: does it bring <b>more people in</b>, turn more of them into <b>buyers</b>, make each <b>basket</b> bigger or richer in margin, or <b>free cash</b> tied up in stock? If it does none of these, it is a cost.',
    facts: [
      { v: '50% ≠ 50%', l: 'a 50% markup on cost is only a 33.3% margin on price: cost 100, price 150, profit 50 ÷ 150' },
      { v: 'T × C × ATV', l: 'the sales identity: traffic × conversion rate × average transaction value' },
      { v: 'GMROI', l: 'gross margin return on inventory investment = gross margin ÷ average inventory at cost' }
    ]
  },
  intro: {
    what: 'Retail is selling goods to the final customer in small quantities. The retailer earns the difference between what it pays the supplier and what the customer pays, and spends most of that difference on stores, people and logistics. A mobile operator’s retail arm sells phones, accessories and service plans through its own stores, dealers, big retailers, the web, the app and the phone.',
    analogy: { icon: '🍋', title: 'A lemonade stand with rent', text: 'You buy lemons for 60 cents a glass and sell a glass for 1 dollar. That 40 cents is your gross margin. Out of it you pay for the pitch and for the friend who helps. Passers-by are traffic, the ones who buy are conversion, and selling a biscuit with the glass is attach. Lemons you bought but did not sell are cash you cannot spend until tomorrow.' },
    steps: [
      { t: 'Buy', d: 'Merchandising decides the <b>assortment</b> (which products to carry) and buys from suppliers on agreed cost and payment terms, for example “pay in 45 days”.' },
      { t: 'Hold', d: 'Stock moves from the supplier to a distribution centre and on to stores. While it sits there it ties up cash and can be stolen, damaged or go out of date. See <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.' },
      { t: 'Attract', d: 'Marketing, location and promotions bring people in. Stores count them with door sensors: this is <b>traffic</b>. Online it is sessions.' },
      { t: 'Sell', d: 'An associate (or the website) turns a visitor into a buyer: <b>conversion</b>. The transaction is rung up on the point of sale. See <a href="ret-pos-payments.html">Point of sale &amp; payments</a>.' },
      { t: 'Grow the basket', d: 'A case, a screen protector and device protection sold with the phone raise the <b>average transaction value</b> and, because accessories carry high margin, the margin %. This is <b>attach</b>.' },
      { t: 'Count the result', d: 'Sales less cost of goods is gross profit. Less rent, wages and other store costs it is the <b>store contribution</b> (often called four-wall profit). Head-office costs come after that.' }
    ],
    widget: 'ret-how-retail-works-intro',
    terms: [
      ['gross margin', 'Sales minus the cost of the goods sold. As a percentage it is divided by <b>sales</b>.'],
      ['markup', 'The same profit expressed as a percentage of <b>cost</b>. Always a bigger number than margin.'],
      ['SKU', 'Stock keeping unit: one sellable product variant, for example one phone model in one colour and storage size.'],
      ['comp sales', 'Comparable-store (same-store) sales: growth counting only stores open long enough to compare with last year.'],
      ['conversion', 'Transactions divided by traffic. 250 sales from 1,000 visitors is 25%.'],
      ['attach rate', 'How many add-ons are sold per main item, for example 0.8 accessories per phone.'],
      ['shrink', 'Stock that is in the books but not on the shelf: theft, damage, miscounts. Usually quoted as % of sales.'],
      ['activation', 'Starting service on a line. In telecom retail it is the real “sale”, because it brings monthly revenue for years.']
    ]
  },
  visual: {
    title: 'Store P&L and funnel simulator',
    caption: 'One month in one phone store. Move the sliders: traffic, conversion and basket set sales; margin sets gross profit; rent and labour are taken off to give the store contribution. Then raise the accessory attach rate and watch profit grow faster than sales, because accessories carry a much higher margin than phones.'
  },
  gotchas: [
    { trap: 'Using “margin” and “markup” as the same word', why: 'Margin divides profit by price, markup divides it by cost. A buyer who is told “we need 40%” and applies a 40% markup to a cost of 60 prices at 84, which is only a 28.6% margin. The target margin of 40% needs a price of 100.', fix: 'Name the base every time. Price for a target margin = cost ÷ (1 − margin). Store the money amounts (cost, price) and derive the percentages.' },
    { trap: 'Judging a store on total sales growth', why: 'A chain can grow total sales just by opening stores while the existing ones decline. Comparable-store sales remove that effect by counting only stores open for a full comparison period, commonly at least 12 months. Each retailer defines its own rule (remodels, relocations, online sales in or out).', fix: 'Report total and comp growth side by side and keep the comp flag per store and date as data, not as a hard-coded list.' },
    { trap: 'Treating every store as the same kind of store', why: 'A company-owned store books retail sales and holds company inventory. An authorised dealer is a separate business: it employs the staff, usually owns or is consigned the stock, and earns commission. The same door sign hides different owners of stock, cash and liability.', fix: 'Model <b>channel</b> and <b>ownership</b> explicitly on location, inventory and order. Financial postings, commission and returns rules all branch on them.' },
    { trap: 'Reading a phone sale like a normal retail sale', why: 'A new phone often carries little or even negative gross margin for an operator. The value is the service revenue of the line over its life. A store that sells many phones with no activations has done little; a store that activates lines and attaches protection has done a lot.', fix: 'Measure telecom stores on activations, upgrades, net additions, attach and early-life churn, next to sales. See <a href="tel-how-telecom-works.html">How a mobile operator works</a>.' },
    { trap: 'Optimising margin % and forgetting turn', why: 'A product with 50% margin that sells twice a year earns less on the cash invested than one with 25% margin that sells twelve times. Slow stock also ends in markdowns.', fix: 'Look at GMROI (margin × turn, on cost) per category, and at days of supply per SKU, not at margin % alone.' },
    { trap: 'Trusting the traffic counter blindly', why: 'Door counters count staff, couriers, children and people who came for a service visit. In a phone store a large share of visitors come to pay a bill or get help, so raw conversion looks low and is not comparable between stores.', fix: 'Record the <b>reason for visit</b> at check-in (sales, service, pickup) and compute conversion on sales opportunities. Calibrate counters and exclude staff.' },
    { trap: 'Paying people on a metric they can inflate', why: 'If commission is paid per activation, some sellers will add lines the customer did not ask for. Sales look good for a month, then the lines are cancelled and trust is lost.', fix: 'Pay on activations that <b>survive</b> a window, claw back early cancellations and monitor outliers. See <a href="ret-pricing-promotions.html">Pricing, promotions &amp; sales compensation</a>.' }
  ],
  scenarios: [
    { title: 'Conversion “drops” after a new check-in app', symptom: 'After stores start checking every visitor in on a tablet, the dashboard shows conversion falling from 31% to 19% in a week. Sales are unchanged.', cause: 'The denominator changed. Before, conversion was transactions ÷ door-counter traffic with a manual correction. Now it is transactions ÷ check-ins, and service visits that used to be invisible are counted.', fix: 'Version the metric definition. Publish both series for a transition period, split check-ins by visit reason and compute sales conversion on sales visits only. Put the definition next to the number on the dashboard.' },
    { title: 'A dealer’s sales are booked as company revenue', symptom: 'Finance finds that accessory sales from 40 dealer stores were posted to the company’s retail revenue for two months. The dealers also report the same sales in their own books.', cause: 'New dealer locations were created with the location type “store” and no owner. The sales posting job used location type alone to choose the ledger account.', fix: 'Reverse and repost the entries. Make <code>owner_party</code> and <code>channel</code> mandatory on a location, derive postings from ownership of the stock sold, and reconcile daily: sales posted per owner against POS totals per owner.' },
    { title: 'Comp sales jump because of a calendar shift', symptom: 'Comp sales for the week show +14%. Nobody believes it.', cause: 'This year’s week contained a major phone launch on Friday. Last year’s launch fell one week later, so the comparison week had none. The date-to-date comparison lined up a launch week with a normal week.', fix: 'Compare on a retail (4-5-4) calendar that aligns weekdays and keep an event calendar (launches, holidays) so reports can show both the raw and the event-adjusted comparison.' },
    { title: 'Staffing follows last month’s rota, not traffic', symptom: 'Saturday afternoon wait times reach 50 minutes and walk-outs rise, while Tuesday mornings have four idle associates. Labour cost is on budget.', cause: 'The schedule was copied from a fixed template. Traffic has an hourly shape and a phone transaction is long (often 30 to 60 minutes with an activation), so a small shortfall creates a long queue.', fix: 'Forecast traffic by hour and visit type, convert to labour hours using handling times, schedule to that curve, offer appointments to flatten peaks, and track wait time and walk-outs as first-class KPIs.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A phone case costs the retailer 24.00 and sells for 40.00. The program prints the markup %, the margin %, and the price needed for a 50% margin on the same cost. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal HUNDRED = new BigDecimal("100");

    static BigDecimal pct(BigDecimal part, BigDecimal base) {
        return part.multiply(HUNDRED).divide(base, 2, RoundingMode.HALF_UP);
    }
    static BigDecimal priceForMargin(BigDecimal cost, BigDecimal margin) {
        return cost.divide(BigDecimal.ONE.subtract(margin), 2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        BigDecimal cost = new BigDecimal("24.00"), price = new BigDecimal("40.00");
        BigDecimal profit = price.subtract(cost);
        System.out.println(pct(profit, cost) + " " + pct(profit, price) + " "
            + priceForMargin(cost, new BigDecimal("0.50")));
    }
}`, options: ['40.00 66.67 36.00', '66.67 40.00 48.00', '66.67 40.00 36.00', '60.00 40.00 48.00'], answer: 1, run: true, expect: '66.67 40.00 48.00', explain: 'Profit is 16. On cost: 16 ÷ 24 = <b>66.67% markup</b>. On price: 16 ÷ 40 = <b>40% margin</b>. For a 50% margin the cost must be half the price: 24 ÷ (1 − 0.5) = <b>48.00</b>. Adding 50% to cost would give 36.00, which is only a 33.3% margin.' },
    { kind: 'predict', q: 'A store has annual sales of 1,200,000, cost of goods sold of 900,000 and average inventory at cost of 150,000. The program prints inventory turn, days of inventory and GMROI. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal sales = new BigDecimal("1200000");
        BigDecimal cogs = new BigDecimal("900000");
        BigDecimal avgInventoryAtCost = new BigDecimal("150000");

        BigDecimal turn = cogs.divide(avgInventoryAtCost, 2, RoundingMode.HALF_UP);
        BigDecimal days = new BigDecimal("365").divide(turn, 2, RoundingMode.HALF_UP);
        BigDecimal gmroi = sales.subtract(cogs).divide(avgInventoryAtCost, 2, RoundingMode.HALF_UP);
        System.out.println(turn + " " + days + " " + gmroi);
    }
}`, options: ['8.00 45.63 2.00', '6.00 60.83 2.00', '6.00 60.83 0.25', '8.00 45.63 8.00'], answer: 1, run: true, expect: '6.00 60.83 2.00', explain: 'Turn uses <b>cost</b> on both sides: 900,000 ÷ 150,000 = 6 turns a year, or 365 ÷ 6 = 60.83 days on the shelf. GMROI = gross margin 300,000 ÷ 150,000 = 2.00: every dollar held in stock returns two dollars of gross margin a year. Dividing sales by inventory at cost (8.00) mixes retail and cost values and overstates turn.' },
    { kind: 'predict', q: 'One month in a store: 4,000 visitors, 25% conversion, average transaction 180, gross margin 30%, rent 12,000 and labour 22,000. The program prints transactions, sales, gross profit and store contribution. What does it print?', code: `public class Main {
    public static void main(String[] a) {
        long traffic = 4000;
        long conversionPct = 25;
        long atv = 180;          // average transaction value, whole dollars
        long marginPct = 30;
        long rent = 12000, labour = 22000;

        long transactions = traffic * conversionPct / 100;
        long sales = transactions * atv;
        long grossProfit = sales * marginPct / 100;
        long contribution = grossProfit - rent - labour;
        System.out.println(transactions + " " + sales + " " + grossProfit + " " + contribution);
    }
}`, options: ['1000 180000 54000 20000', '1000 180000 54000 54000', '1000 720000 216000 182000', '4000 180000 126000 92000'], answer: 0, run: true, expect: '1000 180000 54000 20000', explain: '4,000 × 25% = 1,000 transactions. × 180 = 180,000 sales. × 30% = 54,000 gross profit. Less 34,000 of rent and labour leaves <b>20,000</b>. Note the leverage: rent and labour are mostly fixed, so one more point of conversion (40 transactions, 2,160 of gross profit) goes almost entirely to contribution.' },
    { kind: 'concept', q: 'A retailer holds stock for 60 days on average, collects from customers in 5 days and pays suppliers after 45 days. What is its cash conversion cycle?', options: ['110 days', '20 days', '100 days', '−20 days'], answer: 1, explain: 'Cash conversion cycle = days of inventory + days of receivables − days of payables = 60 + 5 − 45 = <b>20 days</b>. That is how long the retailer’s own cash is tied up. Fast-turning retailers that are paid at once and pay suppliers later can have a negative cycle: suppliers finance the stock.' },
    { kind: 'concept', q: 'In an authorised dealer store selling an operator’s phones and plans, who normally employs the staff and how is the dealer paid?', options: ['The operator employs them; the dealer receives a fixed monthly fee', 'The dealer employs them; the dealer earns commission per activation, spiffs and sometimes a residual share of the customer’s bill, subject to chargebacks', 'The phone manufacturer employs them; the dealer keeps the full service revenue', 'The staff are operator employees paid by the landlord'], answer: 1, explain: 'A dealer is an independent business that runs stores under the operator’s brand. It carries the lease and the payroll. Its income is commission paid by the operator: an upfront amount per activation or upgrade, short-term bonuses (spiffs), sometimes a monthly residual while the customer stays, with clawbacks if the customer leaves early.' },
    { kind: 'concept', q: 'Total sales grew 9% this year. The chain had 100 stores last year and opened 12 more. Comparable-store sales fell 1%. What happened?', options: ['Existing stores sold more per store', 'Growth came from new stores; stores open in both periods sold slightly less', 'The comp number must be wrong because total sales rose', 'Online sales were removed'], answer: 1, explain: 'Comp sales count only stores open in both periods. A fall of 1% there with total growth of 9% means the new stores supplied all the growth, possibly taking some customers from older stores nearby (cannibalisation).' },
    { kind: 'concept', q: 'Which change raises a phone store’s gross <b>margin %</b> the most for the same number of customers?', options: ['Selling one more flagship phone at list price', 'Raising the accessory and protection attach rate', 'Extending opening hours', 'Adding a second door counter'], answer: 1, explain: 'Accessories and protection plans carry far higher margin than handsets. Attaching them to transactions that already happen adds high-margin revenue without extra traffic, so both the basket and the blended margin % rise.' }
  ],
  interview: [
    { q: 'Explain how a retailer makes money, in two minutes.', a: '<p>It buys goods at cost and sells them at a price. The difference is <b>gross margin</b>. From that it pays <b>operating costs</b>: mainly rent and labour, then logistics, marketing and head office. What is left is operating profit.</p><p>Two levers matter. The first is the <b>sales funnel</b>: traffic × conversion × average transaction value, times margin %. The second is <b>inventory productivity</b>: stock is cash, so selling it quickly (high turn) and paying suppliers after you have been paid lets the same cash earn more.</p>', lvl: 'core' },
    { q: 'What is the difference between margin and markup? Give numbers.', a: 'Both describe the same profit. <b>Margin</b> = (price − cost) ÷ price. <b>Markup</b> = (price − cost) ÷ cost. Cost 60, price 100: margin 40%, markup 66.7%. To hit a target margin m, price = cost ÷ (1 − m). Confusing the two is a classic pricing bug: applying “40%” as a markup gives a 28.6% margin.', lvl: 'core' },
    { q: 'What are inventory turn and GMROI, and why do they matter to an engineer?', a: '<p><b>Turn</b> = cost of goods sold ÷ average inventory at cost. COGS 900k and average stock 150k is 6 turns, about 61 days of stock. <b>GMROI</b> = gross margin ÷ average inventory at cost: how many dollars of margin each dollar of stock earns per year.</p><p>They matter because features such as better availability data, ship-from-store or smarter replenishment are justified by them: fewer days of stock for the same sales frees cash.</p>', fu: 'Why use cost rather than retail value for inventory in these ratios? Because the cash tied up is what was paid; mixing retail sales with cost inventory overstates turn.', lvl: 'core' },
    { q: 'Compare company-owned stores, authorised dealers and national retail partners.', a: '<ul><li><b>Company-owned</b>: the company holds the lease, employs staff, owns stock, books the sale. Full control, full cost.</li><li><b>Authorised dealer / franchise</b>: an independent business under the brand. It carries lease and payroll, sells on behalf of the operator and is paid commission, spiffs and sometimes residuals. Stock may be dealer-owned or consigned. Fast to expand, harder to control.</li><li><b>National retailer</b>: a big-box or warehouse chain sells the product, sometimes in a branded store-within-a-store with its own or the operator’s staff. It owns the customer relationship at the till; the operator gets reach and pays commission or sells at wholesale.</li></ul><p>For systems this means different owners of inventory, cash, tax liability and commission on what looks like the same transaction.</p>', lvl: 'core' },
    { q: 'Which KPIs would you put on a store dashboard and how is each defined?', a: '<ul><li><b>Sales</b> and <b>comp sales</b> (same stores, year on year).</li><li><b>Traffic</b>, <b>conversion</b> = transactions ÷ traffic.</li><li><b>ATV</b> (average transaction value) = sales ÷ transactions; <b>UPT</b> (units per transaction).</li><li><b>Attach rate</b>: accessories or protection plans per device sold.</li><li><b>Gross margin %</b>, <b>sales per square foot</b>, <b>sales per labour hour</b>.</li><li><b>Sell-through</b> = units sold ÷ units received in a period.</li><li><b>Shrink</b> as % of sales, <b>NPS</b> (net promoter score: % promoters − % detractors).</li><li>For telecom: activations, upgrades, port-ins, wait time, 90-day churn of lines sold.</li></ul>', fu: 'Which of these are additive across stores and which are ratios you must recompute from the parts? Sales and traffic add up; conversion, ATV and margin % must be recomputed from summed numerators and denominators, never averaged.', lvl: 'core' },
    { q: 'Why is a telecom store different from an ordinary electronics store?', a: '<p>The product sold at the counter is a <b>relationship</b>: an activation creates a line that pays every month. The handset is often sold at thin margin, financed over 24 months or more, and subsidised by promotions paid as bill credits. So the store is an <b>acquisition channel</b> (new lines, port-ins), a <b>retention channel</b> (upgrades) and a <b>service channel</b> (bill questions, SIM swaps, repairs).</p><p>System consequences: a sale needs a credit check, identity verification, number assignment or porting and provisioning before the customer walks out, and inventory is serialised by IMEI. See <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle</a> and <a href="tel-devices-credit-fraud.html">Devices, credit &amp; fraud</a>.</p>', lvl: 'core' },
    { q: 'What is the cash conversion cycle and how can it be negative?', a: 'CCC = days inventory outstanding + days sales outstanding − days payables outstanding. It is the time between paying the supplier and collecting from the customer. If stock sells in 20 days, customers pay at once and suppliers are paid in 45 days, the cycle is −25 days: the retailer holds the customers’ money before the supplier’s invoice is due, so growth funds itself. Device financing does the opposite: the retailer pays for the phone now and collects over 24 months, which is why receivables are often sold or financed.', lvl: 'deep' },
    { q: 'Draw the main systems of a retailer and what each is the system of record for.', a: '<ul><li><b>POS</b>: the transaction at the counter (lines, tax, tenders, receipt).</li><li><b>OMS</b> (order management): orders across channels, sourcing, fulfilment status. See <a href="ret-omnichannel-orders.html">Omnichannel order management</a>.</li><li><b>Inventory / WMS</b>: stock by location and status; warehouse tasks.</li><li><b>ERP</b>: purchasing, general ledger, accounts payable, item and supplier masters.</li><li><b>Pricing and promotion engine</b>: prices by channel and date, promotion rules.</li><li><b>CRM / clienteling</b>: customer profile, interactions, appointments.</li><li><b>Workforce management</b>: forecasts, schedules, time and attendance.</li><li><b>Commissions</b>: who is credited for which sale and what they are paid.</li></ul><p>In telecom the store front end also calls the operator’s BSS for credit, activation and billing: see <a href="tel-bss-oss.html">BSS &amp; OSS</a>.</p>', lvl: 'core' },
    { q: 'How would you model locations so that reports and postings work across channels?', a: '<p>A <code>location</code> has a type (store, kiosk, DC, virtual web store), a <b>channel</b>, an <b>owner party</b> (company or a dealer legal entity), a parent in the district/region hierarchy, tax jurisdiction, opening and closing dates, and a time zone. Hierarchies change, so the parent link is <b>effective-dated</b>: a store moved to another district must still report in the old one for past periods.</p><p>Sales facts carry location, business date (the store’s local trading day, not the UTC date) and the seller. Postings and commission are derived from owner and channel, never from the store name.</p>', fu: 'Why keep a business date separate from the timestamp? A store that closes its tills at 21:00 Pacific time is already on the next UTC day; daily sales must follow the store’s trading day.', lvl: 'deep' },
    { q: 'How do you staff a store to traffic?', a: 'Forecast arrivals by hour and by visit type from history, promotions and events. Multiply by average handling time per type (a phone activation can take 30 to 60 minutes, a bill payment five) to get workload hours. Add shrinkage for breaks and training and round up to shifts that respect labour rules. Appointments and a virtual queue move demand out of peaks. The outcome metrics are wait time, walk-outs and sales per labour hour.', lvl: 'deep' },
    { q: 'What is a planogram and why does it matter to data quality?', a: 'A planogram is the drawing that says which product sits on which fixture, shelf and position, and how many facings it gets. It turns the assortment plan (see <a href="ret-merchandising-forecasting.html">Merchandising &amp; forecasting</a>) into something a store can execute. For systems it defines the <b>expected</b> presentation stock per store, which feeds replenishment minimums. If the planogram says four cases on a peg and the system minimum is one, the shelf looks empty although the system says in stock.', lvl: 'deep' },
    { q: 'Tell me about the retail domain you worked in. How would you structure the answer?', a: '<p>Use four moves. <b>Business</b>: who sells what to whom and how money is made (devices at thin margin, service revenue, accessories at high margin). <b>Channels</b>: which you worked on and who owns stock and staff there. <b>Flow</b>: one transaction end to end, for example a walk-in upgrade with trade-in from check-in to activation and commission. <b>Your part</b>: the system, its scale in general terms, the invariants you protected (no double charge, stock never negative, every promotion auditable) and one incident you fixed.</p><p>Stay with general industry terms and your own contribution; leave out confidential figures and internal names.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Store KPIs from daily facts (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

/** One store, one business day. Additive facts only; ratios are derived. */
record StoreDay(String storeId, int traffic, int transactions, int units,
                int devices, int accessories,
                BigDecimal sales, BigDecimal cogs) {

    StoreDay plus(StoreDay o) {                       // roll up days or stores
        return new StoreDay(storeId, traffic + o.traffic, transactions + o.transactions,
            units + o.units, devices + o.devices, accessories + o.accessories,
            sales.add(o.sales), cogs.add(o.cogs));
    }
}

record Kpis(BigDecimal conversionPct, BigDecimal atv, BigDecimal upt,
            BigDecimal attach, BigDecimal marginPct) {

    static Kpis of(StoreDay d) {
        return new Kpis(
            ratio(BigDecimal.valueOf(d.transactions() * 100L), d.traffic()),
            ratio(d.sales(), d.transactions()),
            ratio(BigDecimal.valueOf(d.units()), d.transactions()),
            ratio(BigDecimal.valueOf(d.accessories()), d.devices()),
            d.sales().signum() == 0 ? BigDecimal.ZERO
                : d.sales().subtract(d.cogs()).multiply(BigDecimal.valueOf(100))
                    .divide(d.sales(), 2, RoundingMode.HALF_UP));
    }
    // never average ratios across stores: sum the parts, then divide once
    private static BigDecimal ratio(BigDecimal num, int den) {
        return den == 0 ? BigDecimal.ZERO : num.divide(BigDecimal.valueOf(den), 2, RoundingMode.HALF_UP);
    }
}`, note: 'Keep additive facts (traffic, transactions, sales, cost) and derive ratios at query time. A district’s conversion is total transactions ÷ total traffic, not the mean of store conversions.' },
    { title: 'Locations, ownership and comp sales (Postgres)', lang: 'sql', code: `CREATE TABLE location (
  location_id   text PRIMARY KEY,
  kind          text NOT NULL CHECK (kind IN ('STORE','KIOSK','DC','WEB')),
  channel       text NOT NULL CHECK (channel IN ('COMPANY_RETAIL','DEALER','NATIONAL_RETAIL','WEB','TELESALES')),
  owner_party   text NOT NULL,              -- company or dealer legal entity
  time_zone     text NOT NULL,
  opened_on     date NOT NULL,
  closed_on     date
);

CREATE TABLE store_day (
  location_id   text NOT NULL REFERENCES location,
  business_date date NOT NULL,              -- the store's trading day, not the UTC date
  traffic       int  NOT NULL,
  transactions  int  NOT NULL,
  sales         numeric(14,2) NOT NULL,
  cogs          numeric(14,2) NOT NULL,
  PRIMARY KEY (location_id, business_date)
);

-- Comparable-store sales for a fiscal period: only company stores that were
-- open at least 12 months before the period started and are still open.
WITH comp AS (
  SELECT location_id FROM location
  WHERE kind = 'STORE' AND channel = 'COMPANY_RETAIL'
    AND opened_on <= DATE '2026-11-01' - INTERVAL '12 months'
    AND (closed_on IS NULL OR closed_on > DATE '2026-11-30')
)
SELECT sum(sales) FILTER (WHERE business_date BETWEEN '2026-11-01' AND '2026-11-30') AS this_year,
       sum(sales) FILTER (WHERE business_date BETWEEN '2025-11-01' AND '2025-11-30') AS last_year,
       round(100 * (sum(sales) FILTER (WHERE business_date BETWEEN '2026-11-01' AND '2026-11-30')
             / nullif(sum(sales) FILTER (WHERE business_date BETWEEN '2025-11-01' AND '2025-11-30'), 0) - 1), 2) AS comp_pct
FROM store_day JOIN comp USING (location_id);`, note: 'The 12-month rule is one common convention; the real rule belongs in a table with effective dates. A production query would also align weekdays using a retail calendar instead of calendar dates.' }
  ]
});
