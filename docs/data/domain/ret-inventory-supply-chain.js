IA.register({
  track: 'domain',
  slug: 'ret-inventory-supply-chain',
  title: 'Inventory & supply chain',
  tagline: 'Inventory is a <b>ledger of movements</b>, not a number in a column. Every receipt, sale, return, transfer and count adjustment is an event, and the balance is their sum. What you can promise a customer is not what is on the shelf: it is <b>on hand − reserved − held back</b>. For phones, every single unit is tracked by its <b>serial number</b>.',
  tldr: {
    problem: 'The system says three in stock, the shelf is empty, the website sold one an hour ago and the store sold the same one a minute later. Without the vocabulary of positions, movements and reservations nobody can say which number was wrong.',
    model: 'A product is a <b>SKU</b>; a barcode (<b>GTIN</b>) identifies the product; a <b>serial</b> (IMEI) identifies one unit. Stock at a location has <b>positions</b>: on hand, reserved, in transit, on hold. <b>Available to sell</b> is derived. Stock flows manufacturer → distribution centre → store or customer, driven by purchase orders and replenishment rules, and flows back through returns and trade-ins. Counts correct the books; the correction is <b>shrink</b>.',
    hook: 'For any stock number ask: <b>which position</b> is it, <b>which events</b> produced it, and <b>when</b> was it last confirmed by a physical count or scan? A balance nobody can rebuild from movements is a guess.',
    facts: [
      { v: '15', l: 'digits in an IMEI: 8 for the type allocation code (the model), 6 for the unit, 1 Luhn check digit' },
      { v: '12 / 13', l: 'digits in a UPC-A (GTIN-12) and an EAN-13 (GTIN-13) barcode; the last one is a mod-10 check digit' },
      { v: '850 · 856 · 810', l: 'the X12 EDI messages for purchase order, advance ship notice and invoice' }
    ]
  },
  intro: {
    what: 'The supply chain gets the right product to the right place before the customer asks for it, and inventory management keeps an honest record of where every unit is. For a phone retailer the stock is small, expensive and easy to steal, so each handset is followed by serial number from the factory box to the customer’s hand and sometimes back again.',
    analogy: { icon: '🏦', title: 'A bank account for boxes', text: 'A bank does not store your balance as one number that it overwrites. It stores deposits and withdrawals, and the balance is the total. Some of the balance may be blocked by a card hold, so your <i>available</i> balance is smaller. Stock works the same way: movements are the truth, on hand is the total, a reservation is the hold, and available to sell is what is left.' },
    steps: [
      { t: 'Plan and buy', d: 'Planners forecast demand and raise a <b>purchase order</b> (PO) to the manufacturer: which SKUs, how many, at what cost, to which distribution centre, by when.' },
      { t: 'Ship and announce', d: 'The supplier ships and sends an <b>advance ship notice</b> (ASN): what is in which carton, including the serial numbers of every phone. The trip itself, with customs and warehouse steps, is in <a href="log-inland-customs-warehouse.html">Inland, customs &amp; warehousing</a>.' },
      { t: 'Receive', d: 'The distribution centre (DC) scans the cartons against the ASN. Matches become on-hand stock; differences (short, over, damaged, wrong item) become <b>discrepancies</b> to settle with the supplier.' },
      { t: 'Replenish stores', d: 'Each store has a minimum and a maximum per SKU. When stock falls to the reorder point, the system creates a transfer from the DC. New phones are <b>allocated</b> by plan instead, because there are not enough for everyone.' },
      { t: 'Sell or fulfil', d: 'A counter sale reduces on hand at once. An online order first <b>reserves</b> a unit, then picks, packs and ships it. See <a href="ret-omnichannel-orders.html">Omnichannel order management</a>.' },
      { t: 'Count and correct', d: 'Staff count part of the stock every day (<b>cycle counts</b>) and high-value stock every shift. Differences are investigated and posted as adjustments. Returns and trade-ins come back through <b>reverse logistics</b>.' }
    ],
    widget: 'ret-inventory-supply-chain-intro',
    terms: [
      ['SKU', 'Stock keeping unit: the retailer’s own code for one sellable variant (model, colour, storage).'],
      ['GTIN', 'Global Trade Item Number: the number in the barcode, assigned by the brand owner. UPC and EAN are GTINs.'],
      ['serialised', 'Stock where each unit has its own identifier and is tracked individually. Phones by IMEI, SIM cards by ICCID.'],
      ['on hand', 'Units physically at a location according to the books.'],
      ['available to sell', 'On hand minus units already promised or held back. The number channels may sell against. Also ATS or ATP (available to promise).'],
      ['safety stock', 'Extra units kept to cover demand or delivery being worse than forecast.'],
      ['ASN', 'Advance ship notice: the supplier’s electronic packing list sent before the goods arrive.'],
      ['shrink', 'The gap between book stock and counted stock: theft, damage and clerical error.']
    ]
  },
  visual: {
    title: 'An inventory ledger you can drive',
    caption: 'One SKU in one store. Press the buttons to post events: receive a delivery, sell at the counter, reserve for an online order, hand over a pickup, take a return, transfer out, run a cycle count. The bar shows how the physical <b>on hand</b> splits into reserved, on hold, safety buffer and available to sell, and the list below is the ledger that produced it. Watch for the moment the reorder flag turns on, and notice which actions change availability without changing what is on the shelf.'
  },
  gotchas: [
    { trap: 'Storing one quantity and overwriting it', why: 'An <code>UPDATE stock SET qty = 7</code> destroys the history. When the count disagrees with the system, nobody can tell whether a receipt was missed, a sale was doubled or a unit was stolen.', fix: 'Write every change as an immutable <b>movement</b> with a type, quantity, reference and timestamp. Keep the balance as a derived total and prove regularly that balance = sum of movements.' },
    { trap: 'Selling against on hand instead of available', why: 'On hand includes units already reserved for online orders, units on hold for inspection and demo units. Promising them again is how the last phone gets sold twice.', fix: 'Expose only <b>available to sell</b> to selling channels: on hand − reserved − hold − safety buffer, floored at zero per location.' },
    { trap: 'Summing availability across locations without flooring', why: 'A store with on hand 2 and reserved 3 (a bad count or a late update) has availability −1. Adding that to the network total hides one real unit elsewhere, or with other bugs shows stock that does not exist.', fix: 'Floor each location at zero before summing, and alert on negative positions: they are data errors that need a count.' },
    { trap: 'Trusting store on-hand to the unit', why: 'Store stock is less accurate than warehouse stock: theft, mis-scans, items in the wrong place, returns not processed. A web order sourced to a store that “has 1” often finds none: <b>phantom inventory</b>.', fix: 'Apply a safety buffer per store and category before publishing store stock online, count high-value items every shift, and flag items that show stock but have had no sales for an unusual time.' },
    { trap: 'Treating a serialised unit like a quantity', why: 'For phones, “quantity 3” is not enough: the system must know <b>which</b> three IMEIs. A sale that records the wrong serial leaves one unit sold on paper but in the drawer, and another in the drawer on paper but gone.', fix: 'Scan the serial at every hand-off (receive, transfer, sale, return) and make the unit row the source of truth: quantity for a serialised SKU is a count of unit rows in a status.' },
    { trap: 'Putting returns straight back on the shelf', why: 'A returned phone may be damaged, locked to the previous owner’s account, or not the unit that was sold. Resold as new, it comes back again with a complaint.', fix: 'Returns land in a <b>hold</b> status. Inspect, match the serial, check locks and blocklist, then route: restock, refurbish, return to vendor or scrap.' },
    { trap: 'Reordering on what is on the shelf alone', why: 'If a replenishment order is already on its way, ordering again when stock is low doubles the delivery.', fix: 'Compare the reorder point with the <b>inventory position</b>: on hand + on order (in transit) − reserved. Order only when the position is at or below the reorder point.' }
  ],
  scenarios: [
    { title: 'The last phone is sold twice', symptom: 'On launch weekend a store hands a customer the last unit of a colour. Ten minutes later a pickup order for the same unit arrives on the store tablet. The online customer drives to the store and finds nothing.', diagnose: 'The order was accepted at 10:02 with store availability 1. The counter sale was committed at 10:01, but the store’s stock update reached the central availability service at 10:04.', cause: 'Availability was read from a cache fed by a periodic batch. There was no reservation step: both channels checked “is there one?” and both said yes.', fix: 'Reserve with a conditional write that can fail, in the system of record, before confirming the order. Publish store sales as events within seconds. Keep a safety buffer of 1 or 2 for store-sourced online orders during launches.', fixCode: `-- succeeds only if a unit is really free; 0 rows updated = sold out
UPDATE stock
SET reserved = reserved + 1, version = version + 1
WHERE sku = 'PHONE-128-BLK' AND location_id = 'S0412'
  AND on_hand - reserved - on_hold - safety_buffer >= 1;`, lang: 'sql' },
    { title: 'Shrink doubles in one district', symptom: 'After the annual count, one district shows shrink at twice the chain average, almost all in accessories.', cause: 'Not theft. A new accessory brand shipped in inner packs of 6. Stores received each inner pack as 6 units, but the ASN and the item master listed the pack as 1 unit of a different GTIN. Receipts were posted at one sixth of the real quantity, then “found” stock was sold and the book went negative, then negative balances were reset to zero.', fix: 'Correct the pack hierarchy in the item master (each, inner, case with their own GTINs and quantities). Repost the receipts. Stop any job that silently resets negative stock: a negative balance is a signal to investigate.' },
    { title: 'Traded-in phones cannot be resold', symptom: 'The refurbishment partner rejects 8% of a month’s trade-ins: the devices are still locked to the previous owner’s cloud account or are reported lost or stolen.', cause: 'Stores accepted trade-ins and issued credit after checking only cosmetic condition. The lock and blocklist checks ran later at the warehouse.', fix: 'Move the checks to the counter: verify the IMEI against the blocklist, confirm the anti-theft lock is off and the device is wiped before the credit is issued. Make the credit provisional until the warehouse grades the unit, with a clear rule for adjusting it. See <a href="tel-devices-credit-fraud.html">Devices, credit &amp; fraud</a>.' },
    { title: 'A hot new phone sits in the wrong stores', symptom: 'Two days after launch, city stores are sold out with waiting lists while suburban stores hold a week of supply. Online shows “out of stock”.', cause: 'Allocation used last year’s launch shares per store and pushed the whole first shipment out. Nothing was held back, and store stock was not offered online.', fix: 'Allocate in waves: fill pre-orders first, send stores a first wave by forecast, keep a reserve at the DC for online and for rebalancing. Turn on ship-from-store or store transfers for the slow locations and re-run allocation daily on actual sell-through.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Four locations report stock for one SKU: on hand, reserved, on hold and safety buffer. The program prints each location’s available-to-sell and the network total. What does it print?', code: `import java.util.List;

public class Main {
    record Position(String location, int onHand, int reserved, int onHold, int safety) {
        int availableToSell() { return Math.max(0, onHand - reserved - onHold - safety); }
    }
    public static void main(String[] a) {
        List<Position> stock = List.of(
            new Position("DC1",   500, 180, 20, 0),
            new Position("S0412",   6,   2,  1, 2),
            new Position("S0977",   3,   1,  0, 2),
            new Position("S1203",   2,   3,  0, 1));   // reserved more than on hand: a data error
        StringBuilder sb = new StringBuilder();
        int total = 0;
        for (Position p : stock) {
            sb.append(p.availableToSell()).append(' ');
            total += p.availableToSell();
        }
        System.out.println(sb + "total=" + total);
    }
}`, options: ['300 1 0 -2 total=299', '500 6 3 2 total=511', '300 1 0 0 total=301', '320 3 2 0 total=325'], answer: 2, run: true, expect: '300 1 0 0 total=301', explain: 'DC1: 500 − 180 − 20 = 300. S0412: 6 − 2 − 1 − 2 = 1. S0977: 3 − 1 − 0 − 2 = 0. S1203 works out at −2 and is floored to <b>0</b>. Without the floor the total would be 299 and the bad record would hide two real units in the DC. The website can promise <b>301</b>, not the 511 that are physically on hand.' },
    { kind: 'predict', q: 'A store sells 8 units a day of a case. The DC delivers in 5 days. Safety stock is 16 and the maximum is 120. The program prints the reorder point, whether to order with 50 on hand and nothing on order, the quantity, and whether to order again once 24 are in transit. What does it print?', code: `public class Main {
    static int reorderPoint(int dailyDemand, int leadTimeDays, int safetyStock) {
        return dailyDemand * leadTimeDays + safetyStock;
    }
    static boolean shouldOrder(int onHand, int onOrder, int rop) {
        return onHand + onOrder <= rop;          // inventory position, not shelf stock
    }
    public static void main(String[] a) {
        int rop = reorderPoint(8, 5, 16);
        int max = 120, onHand = 50;
        boolean first = shouldOrder(onHand, 0, rop);
        int qty = max - (onHand + 0);
        boolean again = shouldOrder(onHand, 24, rop);
        System.out.println(rop + " " + first + " " + qty + " " + again);
    }
}`, options: ['40 false 70 false', '56 true 70 true', '56 true 70 false', '56 false 0 false'], answer: 2, run: true, expect: '56 true 70 false', explain: 'Demand during the lead time is 8 × 5 = 40; plus safety stock 16 gives a reorder point of <b>56</b>. A position of 50 is at or below it, so order up to the maximum: 120 − 50 = <b>70</b>. With 24 already in transit the position is 74, above 56, so no second order. Checking shelf stock alone would order twice.' },
    { kind: 'predict', q: 'A store receives 10 cases at 20.00 and 30 at 24.00, sells 25, then receives 15 at 26.00. The program prints the cost of the 25 sold under weighted average, the same under FIFO, and the weighted average unit cost after the last receipt. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static int qty = 0;
    static BigDecimal value = BigDecimal.ZERO;

    static void receive(int n, String unitCost) {
        qty += n;
        value = value.add(new BigDecimal(unitCost).multiply(BigDecimal.valueOf(n)));
    }
    static BigDecimal avg() { return value.divide(BigDecimal.valueOf(qty), 2, RoundingMode.HALF_UP); }

    public static void main(String[] a) {
        receive(10, "20.00");
        receive(30, "24.00");
        BigDecimal cogsAvg = avg().multiply(BigDecimal.valueOf(25));
        qty -= 25;
        value = value.subtract(cogsAvg);
        // FIFO for the same sale: the oldest layers leave first
        BigDecimal cogsFifo = new BigDecimal("20.00").multiply(BigDecimal.valueOf(10))
            .add(new BigDecimal("24.00").multiply(BigDecimal.valueOf(15)));
        receive(15, "26.00");
        System.out.println(cogsAvg + " " + cogsFifo + " " + avg());
    }
}`, options: ['575.00 560.00 24.50', '560.00 575.00 24.50', '575.00 560.00 23.33', '550.00 560.00 26.00'], answer: 0, run: true, expect: '575.00 560.00 24.50', explain: 'After two receipts: 920.00 for 40 units, average 23.00. Selling 25 costs <b>575.00</b> and leaves 15 units worth 345.00. FIFO takes the 10 at 20.00 and 15 at 24.00: <b>560.00</b>, so FIFO shows 15.00 more profit when costs are rising. After receiving 15 at 26.00: (345.00 + 390.00) ÷ 30 = <b>24.50</b>. A phone would use neither: each IMEI carries its own cost (specific identification).' },
    { kind: 'predict', q: 'GTIN check digits: starting from the rightmost data digit, weights alternate 3, 1, 3, 1…; the check digit brings the weighted sum up to a multiple of 10. The program computes it for an 11-digit UPC-A body and a 12-digit EAN-13 body. What does it print?', code: `public class Main {
    static int checkDigit(String body) {
        int sum = 0;
        for (int i = 0; i < body.length(); i++) {
            int digit = body.charAt(body.length() - 1 - i) - '0';
            sum += digit * (i % 2 == 0 ? 3 : 1);
        }
        return (10 - sum % 10) % 10;
    }
    public static void main(String[] a) {
        System.out.println(checkDigit("03600029145") + " " + checkDigit("400638133393"));
    }
}`, options: ['2 1', '8 9', '2 9', '0 1'], answer: 0, run: true, expect: '2 1', explain: 'UPC-A body 03600029145: weighted sum 58, so the check digit is <b>2</b> and the full code is 036000291452. EAN-13 body 400638133393: sum 89, check digit <b>1</b>, full code 4006381333931. One routine works for GTIN-8, 12, 13 and 14 because the weights are anchored at the right. A valid check digit proves the scan was read correctly, not that the item exists in your catalogue.' },
    { kind: 'concept', q: 'Which statement about SKU, GTIN and IMEI is correct?', options: ['They are three names for the same number', 'SKU is the retailer’s product code, GTIN is the brand owner’s barcode number for the product, IMEI identifies one physical device', 'The IMEI is printed in the barcode on every accessory', 'A GTIN is unique per unit'], answer: 1, explain: 'Thousands of units share one SKU and one GTIN. Each phone has its own IMEI. A retailer maps GTINs to its SKUs (one SKU can have several GTINs, for example after a packaging change), and tracks serialised SKUs unit by unit.' },
    { kind: 'concept', q: 'The ASN says a carton contains 20 phones. The DC scans 19. What should happen?', options: ['Receive 20 to match the paperwork', 'Receive 19, record a shortage discrepancy with the 19 scanned serials, and hold payment for one unit until the supplier answers', 'Reject the whole shipment', 'Adjust the count by +1 at the next cycle count'], answer: 1, explain: 'You receive what you physically scanned. The difference is a discrepancy linked to the PO and ASN, which becomes a claim. Payment follows the <b>three-way match</b> of purchase order, receipt and invoice. Receiving 20 would create a phantom unit that later shows up as “shrink” in a store.' },
    { kind: 'concept', q: 'Which costing method fits serialised phones best, and why?', options: ['Weighted average, because phones are identical', 'Specific identification: each serial keeps its own purchase cost, so the cost of a sale is the cost of that exact unit', 'LIFO, because the newest phones sell first', 'Retail method only'], answer: 1, explain: 'When each unit is tracked and high in value, the actual cost of the unit sold is known, so specific identification is natural. Interchangeable accessories use weighted average or FIFO. LIFO is permitted under US GAAP but not under IFRS.' },
    { kind: 'concept', q: 'A store shows 4 on hand of a popular case, but it has sold none for three weeks while similar stores sell several a day. What is the most likely explanation?', options: ['Customers at this store dislike the case', 'Phantom inventory: the units are not really there, so nothing sells and replenishment never triggers', 'The price is wrong', 'The reorder point is too high'], answer: 1, explain: 'Book stock above the reorder point with zero sales is the signature of phantom inventory. The system believes the shelf is full, so it sends nothing. The fix is a targeted count and an adjustment, which then lets replenishment run.' }
  ],
  interview: [
    { q: 'Explain SKU, UPC/GTIN and serial number, and how they relate in a data model.', a: '<p>A <b>SKU</b> is the retailer’s identifier for a sellable variant. A <b>GTIN</b> (UPC-A with 12 digits, EAN-13 with 13) is the brand owner’s global number printed as a barcode; a table maps GTIN → SKU, many to one. A <b>serial number</b> identifies one physical unit; for phones it is the IMEI.</p><p>Model: <code>item(sku)</code>, <code>item_barcode(gtin, sku, pack_qty)</code>, and for serialised SKUs <code>unit(serial, sku, status, location, cost)</code>. Non-serialised stock is a quantity per SKU and location. For a serialised SKU the quantity is a count of unit rows, never a separately maintained number.</p>', lvl: 'core' },
    { q: 'What is available-to-sell and how do you calculate it?', a: '<p>ATS is what a channel may promise. Per location: <b>on hand − reserved − on hold − safety buffer</b>, floored at zero. Example: on hand 6, reserved 2 for online orders, 1 returned unit awaiting inspection, buffer 2 → ATS 1.</p><p>Network ATS for the website is the sum over the locations allowed to fulfil web orders. Some retailers add inbound stock with a date to give <b>available to promise</b> for pre-orders and backorders.</p>', fu: 'Why a buffer for stores but not for the DC? Store counts are less accurate and updated with delay; the buffer is the price of that uncertainty.', lvl: 'core' },
    { q: 'Why model inventory as events rather than a balance?', a: 'Because stock questions are always “why”: why is the count off, why was this sold twice, who moved this unit. An append-only <b>movement</b> table (receipt, sale, return, transfer out/in, adjustment, reservation, release) gives a full audit trail, lets you rebuild the balance at any past time, makes retries safe through a unique source reference, and feeds finance and analytics from the same facts. The balance table is a projection kept for speed, and a job proves it equals the sum of movements.', lvl: 'core' },
    { q: 'Walk through the flow from purchase order to the store shelf.', a: '<ol><li><b>PO</b> to the supplier (EDI 850), acknowledged (855).</li><li>Supplier ships and sends the <b>ASN</b> (856) with carton contents and serials.</li><li>DC <b>receives</b>: scans cartons against the ASN, records discrepancies, posts on hand.</li><li><b>Put-away</b> to storage locations; quality or security hold if needed.</li><li>Supplier <b>invoice</b> (810) is matched with PO and receipt (three-way match) before payment.</li><li>Store <b>replenishment</b> or launch <b>allocation</b> creates transfer orders; the DC picks, packs and ships.</li><li>Store <b>receives</b> by scanning; units become sellable.</li></ol>', lvl: 'core' },
    { q: 'How does replenishment decide when and how much to order?', a: '<p>The simplest policy is <b>min/max</b>. Reorder point = expected demand during the lead time + safety stock. With 8 a day, 5 days and safety stock 16, that is 56. When the inventory position (on hand + on order − reserved) reaches 56, order up to the maximum.</p><p>Refinements: forecast demand by day with seasonality and promotions, set safety stock from the variability of demand and lead time and the service level wanted, respect pack sizes and delivery schedules, and express stock as <b>days of supply</b> (on hand ÷ daily demand). New products with no history are <b>allocated</b> by plan until real sales exist.</p>', lvl: 'core' },
    { q: 'How do you stop two channels selling the last unit?', a: '<p>Make the claim on stock an atomic, conditional write in the system of record. In SQL: update the stock row adding 1 to <code>reserved</code> only where on hand − reserved − hold − buffer ≥ 1, and treat “0 rows updated” as sold out. Or use an optimistic <code>version</code> column and retry on conflict. For serialised stock, reserve a specific unit with <code>SELECT … FOR UPDATE SKIP LOCKED</code>.</p><p>Around that: the counter sale and the web reservation go through the same service; reservations expire; store events are published in near real time; and a buffer covers what remains. See <a href="ret-omnichannel-orders.html">Omnichannel order management</a>.</p>', fu: 'Why not a distributed lock? The database row already is the lock, with the business condition inside it. A separate lock adds a second thing that can fail and still needs the conditional write for safety.', lvl: 'deep' },
    { q: 'What is shrink and how is it measured and reduced?', a: '<p>Shrink is book stock minus counted stock, valued at cost or retail and quoted as a percentage of sales. Sources: external theft, employee theft, administrative error (mis-receipts, wrong SKU scanned, unprocessed returns), supplier short shipments and damage.</p><p>It becomes visible only when you count: a full <b>physical inventory</b> once or twice a year and <b>cycle counts</b> of part of the stock every day. For phones: counts every shift, units kept in a safe, serial scan at every hand-off, two-person receiving, exception reports (voids, no-receipt returns, adjustments by user) and blocklisting of stolen IMEIs so the device is useless on networks.</p>', lvl: 'core' },
    { q: 'Describe reverse logistics for a phone retailer.', a: '<ul><li><b>Customer returns</b> within the return window: serial match, inspection, then restock as new only if unopened; otherwise open-box, refurbish or return to vendor.</li><li><b>Trade-ins</b>: quote, lock and blocklist checks, provisional credit, shipment to a processing centre, <b>grading</b> (for example A to D), data wipe, then resale as certified pre-owned, use as warranty replacement stock, wholesale auction or recycling.</li><li><b>Warranty exchanges</b>: the customer gets a replacement first or after return; the faulty unit goes to the manufacturer.</li></ul><p>Each path needs its own statuses and its own value: a traded-in device enters stock at the credit given or its expected resale value, not at the price of a new one.</p>', lvl: 'deep' },
    { q: 'What changes when the stock is owned by a dealer or held on consignment?', a: 'Ownership decides whose balance sheet carries the stock, who bears shrink and when revenue is recognised. <b>Dealer-owned</b>: the operator or a distributor sells the device to the dealer; it leaves the operator’s inventory, but the IMEI is still tracked because activation, commission and fraud checks need to know which dealer held it. <b>Consignment</b>: the unit sits in the dealer’s store but still belongs to the supplier until sold; the sale triggers both the customer sale and the transfer of ownership. The model needs an <code>owner</code> on stock separate from <code>location</code>.', lvl: 'deep' },
    { q: 'How would you design the inventory tables for a retailer with serialised and non-serialised stock?', a: '<p><code>stock(sku, location, owner, on_hand, reserved, on_hold, version)</code> for quantities with a check that none is negative. <code>stock_movement(id, sku, location, type, qty, serial, source_type, source_id, occurred_at)</code> append-only, unique on (source_type, source_id, line) for idempotency. <code>unit(serial, sku, status, location, owner, cost)</code> for serialised items with <code>unit_event</code> history. <code>reservation(id, order_line, sku, location, serial, expires_at, status)</code>.</p><p>Writes happen in one transaction: insert the movement, update the projection. A reconciliation job compares projection with summed movements, and unit counts with stock quantities.</p>', lvl: 'deep' },
    { q: 'How is launch-day stock for a new phone handled differently from normal replenishment?', a: 'Supply is short, so stock is <b>pushed</b> by an allocation plan instead of <b>pulled</b> by store sales. Pre-orders are matched to inbound units first, often to specific serials at the DC. Stores receive a first wave by forecast; a reserve stays central for online orders and rebalancing (how to size both: <a href="ret-merchandising-forecasting.html">Merchandising &amp; forecasting</a>). Systems must handle backorders with promised dates, strict receiving (cartons are sealed and counted before the doors open), embargoed sale times per time zone, and a surge of availability queries. Allocation is re-run daily on actual sell-through.', lvl: 'deep' },
    { q: 'What do cycle count results tell you beyond the adjustment itself?', a: 'The adjustment fixes the book. The pattern tells you about process: variances concentrated in one SKU point at a pack-size or barcode mapping error; in one store, at receiving discipline or theft; just after deliveries, at ASN quality; equal and opposite on two similar SKUs, at mis-picks or wrong scans. Track <b>inventory record accuracy</b> (share of SKU-locations where book = count) as a KPI, because every availability promise depends on it.', lvl: 'core' }
  ],
  code: [
    { title: 'Movements and a projected position (Java)', lang: 'java', code: `import java.time.Instant;
import java.util.List;

/** Every stock change is one immutable event. */
sealed interface Movement permits Received, Sold, Returned, TransferredOut, TransferredIn,
                                  Reserved, ReservationReleased, PickedForOrder, Adjusted {
    String sku(); String location(); Instant at();
}
record Received(String sku, String location, int qty, String asnId, Instant at) implements Movement {}
record Sold(String sku, String location, int qty, String txnId, Instant at) implements Movement {}
record Returned(String sku, String location, int qty, String txnId, Instant at) implements Movement {}   // lands on hold
record TransferredOut(String sku, String location, int qty, String transferId, Instant at) implements Movement {}
record TransferredIn(String sku, String location, int qty, String transferId, Instant at) implements Movement {}
record Reserved(String sku, String location, int qty, String orderLine, Instant at) implements Movement {}
record ReservationReleased(String sku, String location, int qty, String orderLine, Instant at) implements Movement {}
record PickedForOrder(String sku, String location, int qty, String orderLine, Instant at) implements Movement {}
record Adjusted(String sku, String location, int delta, String countId, String reason, Instant at) implements Movement {}

record Position(int onHand, int reserved, int onHold) {
    static final Position EMPTY = new Position(0, 0, 0);

    Position apply(Movement m) {
        return switch (m) {
            case Received r            -> new Position(onHand + r.qty(), reserved, onHold);
            case Sold s                -> new Position(onHand - s.qty(), reserved, onHold);
            case Returned r            -> new Position(onHand + r.qty(), reserved, onHold + r.qty());
            case TransferredOut t      -> new Position(onHand - t.qty(), reserved, onHold);
            case TransferredIn t       -> new Position(onHand + t.qty(), reserved, onHold);
            case Reserved r            -> new Position(onHand, reserved + r.qty(), onHold);
            case ReservationReleased r -> new Position(onHand, reserved - r.qty(), onHold);
            case PickedForOrder p      -> new Position(onHand - p.qty(), reserved - p.qty(), onHold);
            case Adjusted a            -> new Position(onHand + a.delta(), reserved, onHold);
        };
    }
    int availableToSell(int safetyBuffer) {
        return Math.max(0, onHand - reserved - onHold - safetyBuffer);
    }
    static Position replay(List<Movement> history) {
        Position p = EMPTY;
        for (Movement m : history) p = p.apply(m);
        return p;
    }
}`, note: 'The position is a fold over the movements. Adding a new movement type forces the switch to handle it, because the interface is sealed.' },
    { title: 'Stock, movements and reservation (Postgres)', lang: 'sql', code: `CREATE TABLE stock (
  sku           text NOT NULL,
  location_id   text NOT NULL,
  on_hand       int  NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved      int  NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  on_hold       int  NOT NULL DEFAULT 0 CHECK (on_hold >= 0),
  safety_buffer int  NOT NULL DEFAULT 0,
  version       bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (sku, location_id)
);

CREATE TABLE stock_movement (
  movement_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku          text NOT NULL,
  location_id  text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('RECEIPT','SALE','RETURN','TRANSFER_OUT','TRANSFER_IN','PICK','ADJUSTMENT')),
  qty          int  NOT NULL,                 -- signed: effect on on_hand
  serial       text,                          -- IMEI for serialised units
  source_type  text NOT NULL,                 -- 'POS_TXN', 'ASN', 'TRANSFER', 'COUNT', 'ORDER_LINE'
  source_id    text NOT NULL,
  occurred_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_type, source_id, sku, kind)  -- the same sale line cannot be posted twice
);

-- Reserve one unit for an online order: one statement, no read-then-write race.
UPDATE stock
SET reserved = reserved + 1, version = version + 1
WHERE sku = $1 AND location_id = $2
  AND on_hand - reserved - on_hold - safety_buffer >= 1
RETURNING on_hand - reserved - on_hold - safety_buffer AS available_after;

-- Proof: the projected balance equals the sum of movements. Any row here is a bug.
SELECT s.sku, s.location_id, s.on_hand, coalesce(m.total, 0) AS from_movements
FROM stock s
LEFT JOIN (SELECT sku, location_id, sum(qty) AS total
           FROM stock_movement GROUP BY sku, location_id) m USING (sku, location_id)
WHERE s.on_hand <> coalesce(m.total, 0);`, note: 'The conditional UPDATE is the whole concurrency control: Postgres locks the row, re-checks the condition and either reserves or updates nothing.' },
    { title: 'Serialised units (Postgres)', lang: 'sql', code: `CREATE TABLE device_unit (
  imei         char(15) PRIMARY KEY,
  sku          text NOT NULL,
  status       text NOT NULL CHECK (status IN
                 ('IN_TRANSIT','AVAILABLE','RESERVED','SOLD','RETURNED_HOLD','DEMO','IN_REPAIR','RETURNED_TO_VENDOR','LOST')),
  location_id  text,
  owner_party  text NOT NULL,                  -- company, dealer or consigning supplier
  unit_cost    numeric(10,2) NOT NULL,         -- specific identification
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Pick a specific free unit for an order without blocking other pickers.
WITH pick AS (
  SELECT imei FROM device_unit
  WHERE sku = 'PHONE-128-BLK' AND location_id = 'DC1' AND status = 'AVAILABLE'
  ORDER BY updated_at
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
UPDATE device_unit u SET status = 'RESERVED', updated_at = now()
FROM pick WHERE u.imei = pick.imei
RETURNING u.imei;

-- Shift count for the safe: units the book says are here vs units scanned tonight.
SELECT u.imei, u.sku
FROM device_unit u
LEFT JOIN count_scan c ON c.imei = u.imei AND c.count_id = 'S0412-2026-12-18-CLOSE'
WHERE u.location_id = 'S0412' AND u.status IN ('AVAILABLE','RESERVED','RETURNED_HOLD','DEMO')
  AND c.imei IS NULL;`, note: 'For serialised stock the unit row is the truth and the quantity is a count of rows. The last query lists exactly which serials are missing, which is what loss prevention needs.' }
  ]
});
