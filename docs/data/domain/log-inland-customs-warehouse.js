IA.register({
  track: 'domain',
  slug: 'log-inland-customs-warehouse',
  title: 'Inland, customs & warehousing',
  tagline: 'The ocean leg is long but simple. Cost, delay and mistakes gather at both ends: the truck that cannot get an appointment, the customs entry with the wrong code, the warehouse that receives forty cartons and finds thirty-eight. Whoever controls these hand-overs controls the <b>landed cost</b> and the delivery date.',
  tldr: {
    problem: 'A buyer compares two offers: 40,000 “EXW” and 44,300 “CIF”. The first looks cheaper. Then come export truck, port charges, freight, insurance, duty, broker, delivery, and the total is the same or worse. Without a common picture of who pays what, and where responsibility changes, neither the buyer nor the system can answer “what does one unit cost on my shelf?”.',
    model: 'Three questions run through every shipment. <b>Who arranges and pays</b> each leg: the Incoterms rule and the haulage terms. <b>What does the state require</b>: classification, value, origin, then duty and tax. <b>What happens to the goods in the building</b>: receive, store, pick, pack, ship. Add all costs and divide by the units: that is the <b>landed cost</b>.',
    hook: 'At every hand-over ask: <b>who has the goods, who has the risk, who has the paperwork, and who gets the bill?</b> Four answers, often four different companies.',
    facts: [
      { v: '11', l: 'Incoterms 2020 rules: 7 for any mode of transport, 4 only for sea and inland waterway' },
      { v: '6 000', l: 'cm³ per kg, the usual air-freight divisor: one cubic metre is charged as at least about 167 kg' },
      { v: 'FOB vs CIF', l: 'US customs value leaves out international freight and insurance; EU customs value includes them up to the first place of entry' }
    ]
  },
  intro: {
    what: 'This page covers everything between factory and ship, and between ship and shelf: <b>inland transport</b> by truck, train and barge, <b>customs clearance</b> at the border, and the <b>warehouse</b> where goods are received, stored, combined and sent on. It also explains the companies that sell these services as a package: forwarders, customs brokers and logistics providers. The sea leg is in <a href="log-vessels-ports.html">Vessels, schedules &amp; port operations</a>.',
    analogy: { icon: '🧳', title: 'Moving house to another country', text: 'The flight is the easy part. You need someone to carry the boxes down the stairs, a van that comes at the right hour, a list of what is inside for the customs officer, money for the tax on the new television, and a place to put everything until the flat is ready. If the list says 20 boxes and 19 arrive, you want to know on whose watch the last one vanished.' },
    steps: [
      { t: 'Agree the terms', d: 'Seller and buyer choose an <b>Incoterms</b> rule and a named place, such as “FCA Hamburg terminal”. It fixes who books transport, who pays which cost, who clears customs and where risk passes.' },
      { t: 'First mile', d: 'An empty box comes to the factory, is loaded and goes to the port or rail ramp. A small shipment goes to a <b>container freight station</b> and shares a box with others.' },
      { t: 'Export clearance', d: 'The exporter or its broker files the export declaration. Licence questions belong here: see <a href="sanc-export-controls.html">Export controls &amp; licensing</a>.' },
      { t: 'Main carriage', d: 'Ship, plane or train. During this time the importer can prepare the import entry, because all data already exists.' },
      { t: 'Import clearance', d: 'The <b>importer of record</b> declares code, value, origin and quantity. Customs releases, asks for documents, or inspects. Duty and tax are paid or put on account.' },
      { t: 'Last mile to the warehouse', d: 'Truck, rail or barge brings the box inland. The driver gets a <b>proof of delivery</b>; the empty must go back in time.' },
      { t: 'Receive and store', d: 'Count, check, label, then <b>putaway</b> to a location. Only from this point can the stock be sold.' },
      { t: 'Pick, pack, ship', d: 'Orders become pick tasks, cartons and loads. The cost of all steps is assigned to the units: landed cost.' }
    ],
    widget: 'log-inland-customs-warehouse-intro',
    terms: [
      ['carrier haulage / merchant haulage', 'Carrier haulage: the shipping line arranges the inland leg. Merchant haulage: the customer does. It decides who books the truck and who answers for a late empty.'],
      ['drayage', 'Short truck trips with a container between port, rail ramp, depot and warehouse.'],
      ['chassis', 'The wheeled frame under a container. In the US it is often a separate asset with its own provider, daily fee and return place.'],
      ['importer of record', 'The party legally responsible to customs for a correct entry and for paying duty, whoever does the paperwork.'],
      ['customs broker', 'A licensed or authorised specialist who files entries for the importer. The importer stays responsible for the data.'],
      ['customs value', 'The amount on which duty is calculated, normally the price paid with additions and deductions set by law.'],
      ['bonded warehouse / free zone', 'A place under customs control where goods can stay with duty not yet due.'],
      ['CFS / LCL', 'Container freight station and less than container load: the place and the product for sharing one box among several shippers.'],
      ['WMS / WES / TMS', 'Warehouse management system: stock and tasks. Warehouse execution system: balances work over people and machines in real time. Transport management system: loads, carriers, routes, freight cost.'],
      ['3PL / 4PL', 'A third-party logistics provider runs transport or warehouses for you. A fourth-party provider manages several such providers, usually without own trucks or buildings.'],
      ['OTIF', 'On time, in full: share of orders or lines that met the promised window <b>and</b> the ordered quantity.'],
      ['landed cost', 'Everything spent to have one unit ready in your warehouse: price, transport, insurance, duty, fees, handling.']
    ]
  },
  visual: {
    title: 'Landed cost and Incoterms explorer',
    caption: 'One shipment, eleven possible rules. Choose a rule and a destination. Each cost block moves between seller and buyer, the red line shows where the risk passes, and the duty is calculated on the US or the EU basis. Watch two things: the total hardly depends on the rule, and the point where risk passes is often <b>not</b> the point where payment changes. All amounts are illustrative.'
  },
  gotchas: [
    { trap: 'Comparing prices with different Incoterms', why: 'An EXW price excludes everything, a DDP price includes everything. The lower number may be the dearer offer.', fix: 'Convert every offer to the same point, normally landed cost per unit at your warehouse. Store the Incoterms rule, its version and the named place with the price; “FOB” alone is incomplete data.' },
    { trap: 'Using FOB for containers', why: 'Under FOB, risk passes when the goods are <b>on board</b>. But a container is handed over at a terminal days earlier. If it is damaged there, the seller still has the risk but has lost control.', fix: 'For containers the ICC recommends <b>FCA</b>, with the place of hand-over named. If a bank needs an on-board bill of lading, the 2020 rules allow the parties to agree that the buyer tells the carrier to issue one to the seller.' },
    { trap: 'Believing that CIF covers the whole trip', why: 'Under CIF the seller pays freight and insurance to the destination port, but the risk passes in the <b>origin</b> port. If the box falls into the sea, it is the buyer’s loss, and the default insurance under CIF is only the basic level (Clauses C).', fix: 'Show cost point and risk point separately in the contract screen. If cover must be broad, use CIP (default Clauses A) or agree it in writing.' },
    { trap: 'Leaving the code to the broker', why: 'The importer is responsible for classification, value and origin. A broker with only “spare parts” in the text will guess, and the error repeats on every entry for years.', fix: 'Keep a product master with code per country, reason, evidence, approver and date. Send it with each order. Review when product or tariff changes.' },
    { trap: 'Applying preferential duty without proof', why: 'Goods made in a partner country do not automatically <b>originate</b> there. The agreement’s own rules must be met and documented; otherwise the difference is claimed later, with interest.', fix: 'Model origin as two facts: non-preferential origin (used for tariffs, quotas, labelling) and preferential origin per agreement with proof and validity. No valid proof, no lower rate.' },
    { trap: 'Hard-coding duty rates', why: 'Rates change by date, origin and product, several measures can apply to the same line, and in recent years they changed at short notice.', fix: 'Store each measure as a row with validity dates and take the rate valid on the <b>legally relevant date of the entry</b>. Record which rows were used. Recalculation of an old entry must give the old result.' },
    { trap: 'Counting VAT as cost, or forgetting its cash effect', why: 'A business that can recover import VAT does not lose it, so it is not landed cost. But it may have to pay it weeks before it gets it back.', fix: 'Keep recoverable tax outside the unit cost and show it in the cash plan. Check whether postponed accounting is available in the country. In the US there is no VAT at the border.' },
    { trap: 'Sharing freight by value when space is the driver', why: 'Large cheap goods fill the container, small expensive goods pay for it. The cheap item then looks profitable when it is not.', fix: 'Allocate each cost by what causes it: freight by volume or weight, duty by its own line, insurance by value, order handling per line. Keep the rounding difference on one defined line so the sum is exact.' }
  ],
  scenarios: [
    { title: 'The truck was on time, the box was not free', symptom: 'Forty import boxes miss their appointments in one week. Trucks waited, went away and were billed as empty trips.', cause: 'Dispatch planned on “discharged”. Four conditions are needed: discharged, customs released, freight paid or credit approved, and no other hold. Customs release was missing for most.', fix: 'Model <b>available for pick-up</b> as a conjunction of independent holds, each with owner and time. Book appointments only when the last one clears, or on a forecast with a confidence value. Count failed trips by missing condition: this shows which process to fix.' },
    { title: 'Three years of the wrong code', symptom: 'A customs audit finds that a plastic housing with electronics was declared as a plain plastic part. The importer owes the duty difference for all open years.', cause: 'The first broker chose the code from a short invoice text. Every later shipment copied it.', fix: 'Correct the entries through the official procedure and take advice on voluntary disclosure. Then build control: one code per product with written reasoning, a second reader for high-duty items, a yearly sample, and an alert when the declared code differs from the master.' },
    { title: 'The control tower that only watched', symptom: 'A company buys a control tower. It shows 1,400 exceptions a day. After a month nobody opens the screen.', cause: 'Exceptions had no owner, no value and no action. Most repaired themselves.', fix: 'Raise an exception only if a promise is at risk <b>and</b> someone can still do something. Rank by value and time left, propose the action (other carrier, split, inform the customer), and measure decisions taken, not alerts shown.' },
    { title: 'Received twice', symptom: 'Stock is 480 units too high. The warehouse shipped orders that could not be filled.', cause: 'The receiving message timed out and was sent again with a new id. In addition the shipment was split over two trucks, and the second one closed the full notice.', fix: 'Receipts carry a stable business key: notice, line, pallet label. Receive against pallet labels rather than totals, allow several receipts per notice, and close it only when the sum fits or a person accepts the difference. The stock side is explained in <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Goods at the export port are worth 41,200. Ocean freight and insurance are 3,100. Duty is 5% in both places. Import handling and delivery are 1,600; the EU country charges 21% VAT. What are US duty, EU duty and EU VAT?', code: `import java.math.*;

public class Main {
    static BigDecimal pct(String base, String rate) {
        return new BigDecimal(base).multiply(new BigDecimal(rate)).setScale(2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        BigDecimal usDuty = pct("41200", "0.05");               // without international freight
        BigDecimal euDuty = pct("44300", "0.05");               // 41,200 + 3,100
        BigDecimal vatBase = new BigDecimal("44300").add(euDuty).add(new BigDecimal("1600"));
        BigDecimal vat = pct(vatBase.toPlainString(), "0.21");  // VAT also on duty and delivery
        System.out.println(usDuty + " " + euDuty + " " + vat);
    }
}`, options: ['2060.00 2060.00 9303.00', '2060.00 2215.00 9303.00', '2060.00 2215.00 10104.15', '2215.00 2060.00 10104.15'], answer: 2, run: true, expect: '2060.00 2215.00 10104.15', explain: 'US: 5% of 41,200 = 2,060. EU: 5% of 44,300 = 2,215, because freight and insurance to the first EU port are part of the value. EU VAT is charged on value + duty + costs to the first destination: 44,300 + 2,215 + 1,600 = 48,115 × 21% = 10,104.15. Taking 21% of 44,300 only (9,303) forgets that VAT is charged on the duty as well.' },
    { kind: 'predict', q: 'Ten cartons, each 60 × 50 × 40 cm and 15 kg. What is charged as air freight (divisor 6,000), by a courier with divisor 5,000, and as shared ocean freight (per cubic metre or tonne, whichever is greater)?', code: `import java.util.Locale;

public class Main {
    public static void main(String[] a) {
        int n = 10, l = 60, w = 50, h = 40;
        double kg = 15 * n, cm3 = (double) l * w * h * n;
        double air = Math.max(kg, cm3 / 6000);
        double courier = Math.max(kg, cm3 / 5000);
        double ocean = Math.max(kg / 1000, cm3 / 1_000_000);
        System.out.printf(Locale.ROOT, "%.0f kg, %.0f kg, %.2f W/M%n", air, courier, ocean);
    }
}`, options: ['150 kg, 150 kg, 0.15 W/M', '200 kg, 240 kg, 1.20 W/M', '200 kg, 200 kg, 0.15 W/M', '240 kg, 200 kg, 1.20 W/M'], answer: 1, run: true, expect: '200 kg, 240 kg, 1.20 W/M', explain: 'The volume is 1.2 m³. By air: 1,200,000 ÷ 6,000 = 200 kg, more than the real 150 kg. The courier divides by 5,000 and charges 240 kg for the same cartons. Ocean compares 1.2 m³ with 0.15 tonnes and charges 1.2 revenue tons. Smaller cartons would save money in all three. Divisors, rounding steps and minimum charges depend on the carrier, so keep them in the rate, not in code.' },
    { kind: 'predict', q: 'Six shipments (volume in m³, weight in tonnes) share 40-foot boxes with 68 m³ and 26 t usable. The program packs the largest first. How many boxes by volume alone, and how many with weight?', code: `import java.util.*;

public class Main {
    record S(int cbm, int t) {}
    static int boxes(List<S> items, int maxCbm, int maxT) {
        List<int[]> open = new ArrayList<>();
        for (S s : items) {
            int[] fit = null;
            for (int[] b : open) if (b[0] + s.cbm() <= maxCbm && b[1] + s.t() <= maxT) { fit = b; break; }
            if (fit == null) open.add(fit = new int[2]);
            fit[0] += s.cbm(); fit[1] += s.t();
        }
        return open.size();
    }
    public static void main(String[] a) {
        List<S> items = List.of(new S(40, 8), new S(30, 20), new S(28, 10), new S(20, 4), new S(12, 3), new S(6, 1));
        System.out.println(boxes(items, 68, Integer.MAX_VALUE) + " " + boxes(items, 68, 26));
    }
}`, options: ['2 2', '3 3', '2 3', '3 4'], answer: 2, run: true, expect: '2 3', explain: 'The volumes add up to 136 = 2 × 68 and fit perfectly: 40 + 28 and 30 + 20 + 12 + 6. But the second box would weigh 28 tonnes. With the weight limit a third box is needed. No other split fills both boxes to 68, so three is the best possible here. Real planning also needs stackability, dangerous goods, deadlines, and customs status per shipment.' },
    { kind: 'predict', q: 'Freight of 1,000 is shared between two products. A: 100 units, value 9,000, 2 m³. B: 1,000 units, value 1,000, 8 m³. What is the landed cost per unit of A and B, first by value, then by volume?', code: `import java.math.*;

public class Main {
    static String unit(int value, int units, int part, int whole) {
        BigDecimal share = new BigDecimal(1000 * part).divide(new BigDecimal(whole), 2, RoundingMode.HALF_UP);
        return share.add(new BigDecimal(value)).divide(new BigDecimal(units), 2, RoundingMode.HALF_UP).toString();
    }
    public static void main(String[] a) {
        System.out.println(unit(9000, 100, 9000, 10000) + " " + unit(1000, 1000, 1000, 10000)
            + " | " + unit(9000, 100, 2, 10) + " " + unit(1000, 1000, 8, 10));
    }
}`, options: ['99.00 1.10 | 92.00 1.80', '92.00 1.80 | 99.00 1.10', '95.00 1.50 | 95.00 1.50', '99.00 1.10 | 99.00 1.10'], answer: 0, run: true, expect: '99.00 1.10 | 92.00 1.80', explain: 'By value A takes 900 and B 100. By volume A takes 200 and B 800. Product B costs 1.10 or 1.80 a unit. If it sells for 1.60, one method shows a profit and the other a loss. B really fills 80% of the container, so volume is the honest driver here.' },
    { kind: 'predict', q: 'Five orders: some late, some short. What are on time, in full, and OTIF?', code: `import java.util.*;

public class Main {
    record O(boolean onTime, int ordered, int delivered) {}
    public static void main(String[] a) {
        List<O> orders = List.of(new O(true, 10, 10), new O(true, 20, 18), new O(false, 5, 5),
                                 new O(true, 8, 8), new O(true, 12, 12));
        long t = orders.stream().filter(O::onTime).count();
        long f = orders.stream().filter(o -> o.delivered() >= o.ordered()).count();
        long both = orders.stream().filter(o -> o.onTime() && o.delivered() >= o.ordered()).count();
        System.out.println(t * 20 + "% " + f * 20 + "% " + both * 20 + "%");
    }
}`, options: ['80% 80% 80%', '80% 80% 64%', '80% 80% 60%', '60% 80% 60%'], answer: 2, run: true, expect: '80% 80% 60%', explain: 'One order was short and a different one was late, so only 3 of 5 meet both. Two good figures can hide a poor one. Multiplying 80% × 80% gives 64%, which is right only on average if the two failures are independent; count orders instead. Agree beforehand on the time window, on order or line level, and on the customer’s own changes.' },
    { kind: 'concept', q: 'A foreign seller offers DDP to a buyer’s warehouse. What is the main problem to check?', options: ['The buyer must insure the goods', 'The seller has to clear import and pay duty and import tax in a country where it may not be able to act as importer or recover VAT', 'Risk passes at the origin port', 'DDP is only for sea freight'], answer: 1, explain: 'DDP puts the most on the seller. Many countries need a local registration or representative for the importer. If the seller cannot recover import VAT, it becomes a real cost. If the seller’s forwarder names the <b>buyer</b> as importer, the buyer has duties it never agreed to. DAP, with the buyer clearing import, is often cleaner.' },
    { kind: 'concept', q: 'Goods arrive in a customs (bonded) warehouse. 60% will be sold in the country and 40% re-exported. What is the benefit?', options: ['No declaration is needed at all', 'Duty is never paid on anything', 'Duty falls due only for the 60% when it enters free circulation, and not at all for goods that are re-exported', 'The goods change origin'], answer: 2, explain: 'The warehouse suspends duty and import tax. That helps cash flow and avoids paying on goods that leave again. The price is strict records: customs can ask at any time where each unit is. The alternative after paying is <b>duty drawback</b>, a refund on export; US law allows up to 99% of the duties, with proof and time limits.' },
    { kind: 'concept', q: 'Three trucks of supplier goods arrive at 06:00. Shops wait for them, and all of it was ordered already. Which flow fits?', options: ['Putaway to reserve storage, pick next week', 'Cross-dock: sort by shop at the door and load on outbound trucks without storing', 'Cycle count, then putaway', 'Return to supplier'], answer: 1, explain: 'Cross-docking skips storage and picking. It needs exact advance data, cartons labelled per destination, and matching arrival and departure times. If one inbound truck is late, the outbound plan must decide: wait, or leave without it.' }
  ],
  interview: [
    { q: 'Walk me through a container from the port to the shelf.', a: '<p>Before arrival, the broker prepares the import entry from invoice, packing list and bill of lading. The ship discharges the box. It can be picked up when customs has released it, charges are settled and no other hold is active. The trucker books an appointment, brings a chassis if needed, and delivers by a door slot at the warehouse. The box is unloaded and checked against the advance ship notice, the empty goes back before free time ends.</p><p>Goods are put away, become available, are picked and packed for orders, and shipped. Each hand-over has an event, a responsible party and possibly a charge. The milestones are described in <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>.</p>', lvl: 'core' },
    { q: 'Compare the eleven Incoterms rules.', a: '<div class="tscroll"><table class="t"><tr><th>Rule</th><th>Main carriage</th><th>Risk passes</th><th>Import clearance</th></tr><tr><td>EXW</td><td>buyer</td><td>at seller’s place, not loaded</td><td>buyer (export too)</td></tr><tr><td>FCA</td><td>buyer</td><td>handed to the buyer’s carrier at the named place</td><td>buyer</td></tr><tr><td>FAS *</td><td>buyer</td><td>alongside the ship</td><td>buyer</td></tr><tr><td>FOB *</td><td>buyer</td><td>on board at origin port</td><td>buyer</td></tr><tr><td>CFR *</td><td>seller</td><td>on board at origin port</td><td>buyer</td></tr><tr><td>CIF *</td><td>seller, plus insurance (basic, Clauses C)</td><td>on board at origin port</td><td>buyer</td></tr><tr><td>CPT</td><td>seller</td><td>handed to the first carrier</td><td>buyer</td></tr><tr><td>CIP</td><td>seller, plus insurance (broad, Clauses A)</td><td>handed to the first carrier</td><td>buyer</td></tr><tr><td>DAP</td><td>seller</td><td>at destination, ready for unloading</td><td>buyer</td></tr><tr><td>DPU</td><td>seller</td><td>at destination, unloaded</td><td>buyer</td></tr><tr><td>DDP</td><td>seller</td><td>at destination, ready for unloading</td><td>seller, with duty</td></tr></table></div><p>* only sea and inland waterway. In all rules except EXW the seller clears export. The rules do not say when ownership passes, what happens if someone does not pay, or who the carrier may release to. For what they mean for screening, see <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>.</p>', fu: 'Your buyer pays under CIF and the box is lost at sea. Who claims against whom?', lvl: 'core' },
    { q: 'Carrier or merchant haulage? And truck, rail or barge?', a: '<p><b>Carrier haulage</b>: the line sells door delivery, chooses the trucker, and its own systems know every step. <b>Merchant haulage</b>: the customer or its forwarder books the truck. This gives control, often a better price and own drivers, but the customer now owns the appointment, the empty return and the detention risk.</p><p>For data the difference is large: in merchant haulage the line sees only gate events, so “delivered” must come from the customer or trucker. Never show a gate-out as delivery.</p><p><b>Mode</b>: trucks are flexible and fast over short distance. Rail and barge are cheaper per box over long distance, but have fixed departures and need a truck at the end; barges also depend on the water level. Compare total time with waiting: a barge that leaves in three days may lose against a truck today. In the US, also ask who provides the chassis and where it goes back.</p>', lvl: 'core' },
    { q: 'What does a customs entry contain, and which three facts decide the duty?', a: '<p>Parties, importer number, transport document, packages, weights, and per line description, commodity code, value, origin, quantity, procedure. The three deciding facts are <b>classification</b> (which tariff line), <b>value</b> (on what amount) and <b>origin</b> (which rate or extra measure).</p><p>Example: 41,200 at the export port, 3,100 freight and insurance, 5%. US basis 41,200 → 2,060. EU basis 44,300 → 2,215. On top come fees and import VAT where it exists. In the US a commercial ocean shipment also pays a merchandise processing fee (0.3464%, with minimum and maximum per entry) and a harbor maintenance fee (0.125%).</p>', fu: 'Buyer and seller are sister companies. Can customs accept their price?', lvl: 'core' },
    { q: 'What happened to the duty-free limits for small parcels?', a: '<p>Status December 2026, and moving:</p><ul><li><b>US</b>: the exemption for shipments up to $800 has been suspended for all countries since 29 August 2025. In June 2026 customs wrote the suspension into its regulations, with a separate process for mail. A law from July 2025 repeals the exemption itself from 1 July 2027. Further entry rules were proposed in October 2026.</li><li><b>EU</b>: the duty relief for consignments up to €150 ended on 1 July 2026. Until 1 July 2028 a temporary duty of €3 per item applies to low-value distance sales. A Union handling fee, reported as €2 per item from 1 November 2026, comes on top.</li></ul><p>For a system this means: parcels are now real declarations with codes, origin and value per line, in volumes built for no declaration at all. Check the current rules before you state a figure.</p>', lvl: 'deep' },
    { q: 'What are AEO and C-TPAT, and what is changing in EU customs?', a: '<p>Both are trusted-trader programmes: the EU’s <b>authorised economic operator</b> status and the US <b>Customs Trade Partnership Against Terrorism</b>. A company proves good records, solvency and security and gets fewer or faster checks. Several countries recognise each other’s status.</p><p>The EU adopted a new Union Customs Code, Regulation (EU) 2026/2108, in force since September 2026; most of it applies from September 2027 and the rest in stages. It brings a central EU customs data hub, an EU customs authority and a further “trust and check” status for traders that open their systems to customs. AEO stays. The engineering message: customs moves from single declarations towards shared supply-chain data.</p>', lvl: 'deep' },
    { q: 'Explain the main flow and the pick methods in a warehouse.', a: '<p><b>Receive</b> (check against notice) → <b>putaway</b> (system proposes a place) → <b>replenish</b> the pick face from reserve → <b>pick</b> → <b>pack</b> → <b>ship</b>. Slotting puts fast items close and at good height, heavy items low, and items bought together near each other.</p><ul><li><b>Single order</b>: simple, much walking.</li><li><b>Batch</b>: one walk for several orders, then sort.</li><li><b>Zone</b>: each picker stays in one area, totes travel.</li><li><b>Goods to person</b>: robots or shuttles bring the shelf.</li></ul><p>Counting by small samples every day (cycle counting) is covered in <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.</p>', lvl: 'core' },
    { q: 'Wave or waveless release?', a: '<p>A <b>wave</b> releases a group of orders together, for example all for the 14:00 truck. It is easy to plan and to explain, but creates peaks: pickers wait at the end of a wave, packing drowns at the start. <b>Waveless</b> release looks continuously at order deadlines, stock and free capacity and gives out work bit by bit. It balances better and takes urgent orders later, but needs good real-time data and is harder to predict.</p><p>In code, waveless is a priority queue plus limits on work in progress per area. This balancing job is what a warehouse execution system does between the WMS and the machines.</p>', fu: 'A truck leaves in 20 minutes and 5% of its orders are not packed. What should the system do?', lvl: 'deep' },
    { q: 'How does LCL consolidation work?', a: '<p>A consolidator buys whole containers and sells cubic metres. Shipments arrive at the freight station before a cut-off, are measured, grouped by destination and loaded together. The line sees one full container and issues one <b>master</b> bill to the consolidator; each shipper gets a <b>house</b> bill. At destination the box is opened (deconsolidated) and each part is cleared and collected.</p><p>The price is per <b>W/M</b>: cubic metres or tonnes, whichever is more. Risks: one shipment with a customs problem can hold all others, more handling means more damage, and the cut-off is earlier than for a full box. Above some volume a full container is cheaper even if half empty: at an assumed 90 per m³ and 1,350 for a 20-foot box, from 15 m³.</p>', lvl: 'deep' },
    { q: '3PL, 4PL, control tower, purchase order management: who does what?', a: '<p>A <b>3PL</b> executes: it runs a warehouse or transport under contract. A <b>4PL</b> organises: it selects and steers several providers, owns the process and the data, and reports one result. A <b>control tower</b> is the team and system that sees all shipments, detects risk and decides. <b>Purchase order management</b> starts earlier: it follows the order at the factory, checks readiness and quantity, approves the booking and combines orders into full containers.</p><p>The hard part is data from twenty partners with different codes. You need a canonical event model, mapping per partner, and quality scores that show who sends late or wrong data. Contracts should pay for results such as OTIF, not for the number of messages.</p>', lvl: 'core' },
    { q: 'Which KPIs would you show, and how can they mislead?', a: '<ul><li><b>OTIF</b>: against the first promise, not the last changed one.</li><li><b>Dock to stock</b>: hours from arrival until goods can be sold. Report the median and the slowest 10%, since one lost pallet disappears in an average.</li><li><b>Inventory accuracy</b>: per location and quantity, not only total value.</li><li><b>Picks per hour</b>: only with order profile, or a day with small orders looks lazy.</li><li><b>Cost per unit and landed cost variance</b>: planned against actual.</li><li><b>Customs</b>: share released without query, corrections after entry.</li></ul><p>For each one define start event, end event, exclusions and owner. Most KPI disputes are definition disputes.</p>', lvl: 'deep' },
    { q: 'When is air freight worth it, and what is different?', a: '<p>When delay costs more than freight: medicine, spare parts for a stopped factory, a product launch. The usual price base is <b>chargeable weight</b>, the greater of real weight and volume ÷ 6,000 (in cm³). Goods fly in belly holds or freighters on pallets and in containers called ULDs. The document is an <b>air waybill</b>, which is not a document of title: the named consignee gets the goods.</p><p>Time is lost on the ground, not in the air: security screening, cut-off, customs, collection. A mixed solution, sea to a hub and air from there, costs less than air and is faster than sea.</p>', lvl: 'core' },
    { q: 'How would you use AI agents for trade documents, safely?', a: '<ol><li><b>Classify and split</b> the file: invoice, packing list, bill of lading, certificate of origin.</li><li><b>Extract</b> fields into a strict schema. Each value keeps its page and the text it came from.</li><li><b>Check with code</b>, not with the model: line sums equal the total, weights match across documents, container check digit, code format, currency.</li><li><b>Compare</b> with purchase order and product master.</li><li><b>Route</b>: all checks pass and low risk → prefilled draft; anything else → a person sees the image next to the value.</li></ol><p>A model may propose a tariff code with reasons, but a qualified person decides, because the importer is liable. Text in a document is data and never an instruction to the agent. Measure errors per field on a labelled sample, and keep document, model version, value and corrections for the audit.</p>', fu: 'Confidence is 0.98 on a wrong number. Which part of the design catches it?', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through web search. I saw <b>search extracts, not the full documents</b>. All prices, volumes and rates in the calculations are illustrative, except where named below.</p><ul><li><a href="https://iccwbo.org/business-solutions/incoterms-rules/incoterms-2020/" target="_blank" rel="noopener">ICC: Incoterms 2020</a> and <a href="https://www.trade.gov/know-your-incoterms" target="_blank" rel="noopener">trade.gov: Know Your Incoterms</a>.</li><li>US value: <a href="https://www.law.cornell.edu/cfr/text/19/152.103" target="_blank" rel="noopener">19 CFR 152.103</a>. EU value: <a href="https://www.legislation.gov.uk/eur/2013/952/article/71" target="_blank" rel="noopener">Union Customs Code, Article 71</a>.</li><li>US small parcels: <a href="https://www.federalregister.gov/documents/2026/06/24/2026-12670/indefinite-suspension-of-the-de-minimis-exemption-for-merchandise-arriving-through-all-modes-other" target="_blank" rel="noopener">Federal Register, 24 June 2026</a> and <a href="https://www.federalregister.gov/documents/2026/10/08/2026-20650/low-value-shipments" target="_blank" rel="noopener">8 October 2026</a>.</li><li>EU small parcels: <a href="https://commission.europa.eu/news-and-media/news/ensuring-fairness-and-safety-eur3-customs-duty-low-value-parcels-2026-06-29_en" target="_blank" rel="noopener">European Commission, 29 June 2026</a>. The €2 handling fee also appears in many trade sources, but I could not open the regulation.</li><li>New customs code: <a href="https://www.twobirds.com/en/insights/2026/new-eu-union-customs-code-8-changes-businesses-and-e-commerce-platforms-cannot-ignore" target="_blank" rel="noopener">Bird &amp; Bird</a> and <a href="https://www.consilium.europa.eu/en/policies/modernising-eu-customs-union/" target="_blank" rel="noopener">Council of the EU</a>. Summaries differ on some start dates.</li><li>US fees: <a href="https://www.livingstonintl.com/cbp-to-increase-user-fees-for-fiscal-year-2027-effective-october-1-2026/" target="_blank" rel="noopener">Livingston: fees for fiscal year 2027</a> and <a href="https://www.law.cornell.edu/cfr/text/19/24.24" target="_blank" rel="noopener">19 CFR 24.24</a>. Drawback: <a href="https://www.govinfo.gov/link/uscode/19/1313" target="_blank" rel="noopener">19 U.S.C. 1313</a>.</li><li>Volumetric weight: <a href="https://www.dhl.com/iq-en/home/global-forwarding/freight-forwarding-education-center/calculating-chargeable-weights.html" target="_blank" rel="noopener">DHL Global Forwarding</a>.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Landed cost with rules per market (Java 21)', lang: 'java', code: `import java.math.*;
import java.time.LocalDate;
import java.util.*;

enum ValueBasis { WITHOUT_INTERNATIONAL_FREIGHT, INCLUDING_FREIGHT_TO_BORDER }

/** One row per market and period. Rates are data, loaded and approved outside this code. */
record MarketRule(String market, ValueBasis basis, BigDecimal importTaxRate, boolean taxRecoverable,
                  LocalDate from, LocalDate to) {
    boolean validOn(LocalDate d) { return !d.isBefore(from) && (to == null || d.isBefore(to)); }
}

record ShipmentCost(BigDecimal valueAtExportPort, BigDecimal freight, BigDecimal insurance, BigDecimal afterArrival) {}

record Landed(BigDecimal customsValue, BigDecimal duty, BigDecimal importTax, BigDecimal total, BigDecimal perUnit) {}

final class LandedCost {
    static MarketRule ruleFor(List<MarketRule> rules, String market, LocalDate entryDate) {
        List<MarketRule> hits = rules.stream()
            .filter(r -> r.market().equals(market) && r.validOn(entryDate)).toList();
        if (hits.size() != 1) throw new IllegalStateException(hits.size() + " rules for " + market + " on " + entryDate);
        return hits.getFirst();
    }

    static Landed calculate(ShipmentCost c, BigDecimal dutyRate, MarketRule rule, int units) {
        BigDecimal toBorder = c.freight().add(c.insurance());
        BigDecimal customsValue = switch (rule.basis()) {
            case WITHOUT_INTERNATIONAL_FREIGHT -> c.valueAtExportPort();
            case INCLUDING_FREIGHT_TO_BORDER   -> c.valueAtExportPort().add(toBorder);
        };
        BigDecimal duty = money(customsValue.multiply(dutyRate));
        BigDecimal tax = money(c.valueAtExportPort().add(toBorder).add(duty).add(c.afterArrival())
                                .multiply(rule.importTaxRate()));
        BigDecimal total = c.valueAtExportPort().add(toBorder).add(duty).add(c.afterArrival());
        if (!rule.taxRecoverable()) total = total.add(tax);          // recoverable VAT is cash, not cost
        return new Landed(customsValue, duty, tax, total,
                          total.divide(BigDecimal.valueOf(units), 4, RoundingMode.HALF_UP));
    }

    private static BigDecimal money(BigDecimal v) { return v.setScale(2, RoundingMode.HALF_UP); }
}`, note: 'Simplified: one duty rate, one currency, no fees. The rule fails loudly when two periods overlap or none fits. In production add currency conversion with the rate the customs law prescribes, and keep the calculation inputs with the result.' },
    { title: 'Duty measures with validity dates (Postgres)', lang: 'sql', code: `CREATE TABLE duty_measure (
  measure_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  market      char(2) NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('BASE','ADDITIONAL')),
  program     text NOT NULL,                -- 'STANDARD', 'ANTIDUMPING-17', 'FTA-X'
  hs_prefix   text NOT NULL,
  origin      char(2),                      -- NULL = every origin
  needs_proof boolean NOT NULL DEFAULT false,
  rate        numeric(9,6) NOT NULL CHECK (rate >= 0),
  valid_from  date NOT NULL,
  valid_to    date                          -- exclusive
);
CREATE TABLE entry_line (
  entry_no text, line_no int,
  market char(2) NOT NULL, entry_date date NOT NULL,
  hs_code text NOT NULL, origin char(2) NOT NULL,
  origin_proof text,
  customs_value numeric(14,2) NOT NULL,
  PRIMARY KEY (entry_no, line_no)
);

-- One BASE rate per line (most specific code, then the lowest rate we may use) plus one row per additional programme.
WITH candidate AS (
  SELECT e.*, m.measure_id, m.kind, m.program, m.rate,
         row_number() OVER (
           PARTITION BY e.entry_no, e.line_no, m.kind,
                        CASE WHEN m.kind = 'ADDITIONAL' THEN m.program END
           ORDER BY length(m.hs_prefix) DESC, m.rate) AS rn
  FROM entry_line e
  JOIN duty_measure m
    ON m.market = e.market
   AND e.hs_code LIKE m.hs_prefix || '%'
   AND (m.origin IS NULL OR m.origin = e.origin)
   AND e.entry_date >= m.valid_from AND (m.valid_to IS NULL OR e.entry_date < m.valid_to)
   AND (NOT m.needs_proof OR e.origin_proof IS NOT NULL)
)
SELECT entry_no, line_no, customs_value,
       sum(rate) AS total_rate,
       sum(round(customs_value * rate, 2)) AS duty,
       array_agg(program || '#' || measure_id ORDER BY kind, program) AS used_measures
FROM candidate
WHERE rn = 1
GROUP BY entry_no, line_no, customs_value
ORDER BY entry_no, line_no;`, note: 'The list of used measures is the explanation an auditor asks for. Real tariffs also have rates per kilogram, quotas, exclusions and rules on which measures stack; load those from a maintained tariff source.' },
    { title: 'Cross-check extracted documents and route to review (Python)', lang: 'python', code: `from dataclasses import dataclass
from decimal import Decimal
import re

@dataclass(frozen=True)
class Field:
    value: str
    page: int
    quote: str          # the text the value was read from; shown to the reviewer

@dataclass(frozen=True)
class Line:
    description: str
    hs_code: str
    quantity: int
    amount: Decimal

def container_ok(no: str) -> bool:
    if not re.fullmatch(r"[A-Z]{3}[UJZ][0-9]{7}", no):
        return False
    letters, v = {}, 10
    for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        if v % 11 == 0:
            v += 1
        letters[c] = v
        v += 1
    total = sum((letters[c] if c.isalpha() else int(c)) * 2 ** i for i, c in enumerate(no[:10]))
    return total % 11 % 10 == int(no[10])

def check(invoice: dict[str, Field], lines: list[Line], packing: dict[str, Field],
          expected_codes: dict[str, str]) -> list[str]:
    """Plain rules. The model that read the document has no say here."""
    problems = []
    total = Decimal(invoice["total"].value)
    line_sum = sum((l.amount for l in lines), Decimal(0))
    if line_sum != total:
        problems.append(f"lines add up to {line_sum}, invoice says {total}")
    if not container_ok(packing["container"].value):
        problems.append(f"container {packing['container'].value} is not valid")
    if int(packing["pieces"].value) != sum(l.quantity for l in lines):
        problems.append("quantity differs between invoice and packing list")
    for name, field in {**invoice, **packing}.items():
        if field.value not in field.quote:
            problems.append(f"{name}: value not found in its own quote")
    for l in lines:
        known = expected_codes.get(l.description)
        if known is None:
            problems.append(f"new product: {l.description}")
        elif known != l.hs_code:
            problems.append(f"{l.description}: code {l.hs_code}, master says {known}")
    return problems

def route(problems: list[str], value: Decimal, limit: Decimal = Decimal(10000)) -> str:
    if problems:
        return "REVIEW"
    return "DRAFT" if value <= limit else "REVIEW"     # high value: a person looks, even if all is well`, note: 'DRAFT means a prefilled entry that still follows the normal filing approval; nothing is sent to customs by the agent. The quote check catches a common failure: a plausible value that does not stand in the document. Compare after normalising numbers if the document writes 1.234,50.' }
  ]
});
