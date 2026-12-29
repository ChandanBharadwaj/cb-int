IA.register({
  track: 'domain',
  slug: 'cmp-retail',
  title: 'Retail: India & global peers compared',
  tagline: 'Selling a phone over a counter is the same act in Dallas, Mumbai and Munich. What changes is <b>how tax enters the price</b>, <b>what the sticker means in law</b>, <b>how the customer pays and finances</b>, <b>what the invoice must carry</b> and <b>which codes identify the product, the seller and the address</b>. This page puts the US, India and the EU on the same rows, names the general and telecom retail peers, and lists what an engineer must relearn when moving between them.',
  tldr: {
    problem: 'An engineer who built point-of-sale and order systems for US stores assumes tax is added at checkout from the store’s ZIP code, the sticker price is a suggestion, the customer pays by card and the phone is financed on the operator’s bill. In India every one of those assumptions is wrong: the printed price already contains tax and is a legal ceiling, the customer scans a QR code, a finance company pays for the phone, and the invoice needs a tax registration number and a product tax code.',
    model: 'Every market answers the same ten questions: is tax inside or on top of the shelf price, what legal status the sticker has, how people pay at the counter, how phones are financed, what an invoice must show, how a product is coded, how an address is coded, when the financial year ends, when the peak comes, and which data law applies. Fill the same table per market and keep the answers in rule tables keyed by jurisdiction and effective date.',
    hook: 'India in one line: <b>tax-inclusive MRP that nobody may exceed, GST split by state (CGST + SGST or IGST), UPI at the counter, EMI from a finance company, a serial-numbered GST invoice, and a retail landscape where small independent shops still do most of the selling</b>.',
    facts: [
      { v: '18%', l: 'GST on mobile phones in India (HSN 8517), unchanged by the 22 September 2025 slab reform; charged as CGST 9% + SGST 9% inside a state or IGST 18% across states' },
      { v: '45 + DC', l: 'US states that levy a statewide sales tax, plus the District of Columbia; there is no federal VAT, and local add-ons mean the rate depends on the exact location' },
      { v: '₹5 crore', l: 'annual turnover above which an Indian business must issue B2B e-invoices with an IRN (since 1 August 2023); goods moving with a value above ₹50,000 need an e-way bill' }
    ]
  },
  intro: {
    what: 'Read this page as a translation table for someone who knows US retail, and telecom retail in particular (stores, dealers, devices, activations), and wants to talk credibly about India or Europe. The general mechanics are on the sibling pages: <a href="ret-how-retail-works.html">how retail works</a>, <a href="ret-pos-payments.html">point of sale and payments</a>, <a href="ret-inventory-supply-chain.html">inventory and supply chain</a>, <a href="ret-omnichannel-orders.html">omnichannel orders</a>, <a href="ret-pricing-promotions.html">pricing and promotions</a>, and for the phone side <a href="tel-devices-credit-fraud.html">devices, credit and fraud</a> and <a href="tel-subscriber-lifecycle.html">subscriber lifecycle</a>. The firm page is <a href="co-tmobile.html">T-Mobile US in public facts</a>; operators are compared in <a href="cmp-telecom.html">telecom: India and peers</a>; UPI and the other rails are in <a href="cmp-banking.html">banking: India and peers</a>. Indian amounts use <b>lakh</b> (100,000) and <b>crore</b> (10,000,000).',
    analogy: { icon: '🏷️', title: 'Three price tags on the same phone', text: 'A US tag says 799.99 and the till adds tax that depends on where the store stands. An Indian box says “MRP ₹79,999 (incl. of all taxes)” and no shop may charge more, though many charge less. A German tag says 799 € and 19% VAT is already inside. The phone is identical. The tag is a different legal object in each country, and your price and tax engine must know which one it is holding.' },
    steps: [
      { t: 'Market structure', d: '<b>US:</b> a few very large chains and one very large online retailer; e-commerce was about <b>17.9% of total retail sales in Q3 2026</b> (US Census Bureau quarterly estimate; check the adjusted figure in the release). <b>India:</b> most retail is still <b>unorganised</b>: millions of small family-run <b>kirana</b> stores (sources cite 13 to 14 million) that, depending on the source and definition, handle roughly 80% to 90% of grocery sales. Organised chains, e-commerce and <b>quick commerce</b> (delivery in minutes from small “dark stores”) are growing fast from a small base. <b>EU and UK:</b> strong national grocery chains and discounters, consumer law harmonised at EU level, VAT in every shelf price.' },
      { t: 'Named peers, US', d: 'Latest full years: <b>Walmart</b> revenue $713.2 billion in FY2026 (year ended 31 January 2026), more than 10,900 stores in 19 countries. <b>Amazon</b> net sales $716.9 billion in 2025, of which AWS was $128.7 billion. <b>Costco</b> net sales $297.2 billion in FY2026 (ended 30 August 2026), 939 warehouses. <b>Target</b> net sales $104.8 billion in FY2025 (ended 31 January 2026), 1,995 stores. <b>Best Buy</b>, the consumer-electronics peer, revenue about $41.7 billion in FY2026. <b>Apple</b> runs roughly 535 to 540 own stores worldwide (third-party counts, mid-2026).' },
      { t: 'Named peers, India', d: '<b>Reliance Retail</b> (grocery, fashion, Reliance Digital and My Jio stores for electronics, JioMart online): gross revenue about ₹3.70 lakh crore and 20,160 stores in FY2026 (year ended 31 March 2026). <b>DMart</b> (Avenue Supermarts): 500 stores at 31 March 2026. <b>Tata</b>: Croma (electronics, 500+ stores in 180+ cities), Trent (Westside and Zudio, 1,286 stores at 31 March 2026), BigBasket. <b>Aditya Birla</b>: Pantaloons and fashion brands, split into two listed companies in 2025. Online: <b>Flipkart</b> (Walmart-owned; moved its holding company from Singapore to India in March 2026; IPO not filed as far as public reports show), <b>Amazon India</b>, <b>Meesho</b> (listed on NSE and BSE on 10 December 2025). Quick commerce: <b>Blinkit</b> (Eternal), <b>Swiggy Instamart</b>, <b>Zepto</b> (IPO approved by SEBI in 2026, then reported as postponed).' },
      { t: 'Telecom and phone retail', d: '<b>US:</b> operators sell most phones, through company-owned stores, exclusive <b>authorised retailers</b> (dealers running branded stores), national retailers such as Best Buy, Walmart and Costco, and Apple. Verizon sold about 274 company stores to authorised retailers in August 2026, leaving about 1,000 company-owned. <b>India:</b> operators sell <b>connections</b>, not phones. Phones are bought unlocked from multi-brand chains (Croma, Reliance Digital, Vijay Sales, Sangeetha, Poorvika), brand stores (Samsung, Xiaomi, Apple with seven own stores by December 2026), tens of thousands of independent shops, or online. SIMs and recharges flow distributor → retailer → customer, and recharges increasingly go through UPI apps.' },
      { t: 'Tax and the price tag', d: '<b>US:</b> state and local <b>sales tax</b> is added at checkout; the rate depends on the location and can be zero. <b>India:</b> <b>GST</b> is inside the printed <b>MRP</b> (maximum retail price). A sale inside one state splits the tax into CGST and SGST; a sale shipped across a state border carries IGST at the same total rate. Since 22 September 2025 most goods sit in a 5% or 18% slab with 40% for a short list of luxury and sin goods; phones stayed at 18%. <b>EU:</b> <b>VAT</b> is inside the shelf price; standard rates run from 17% to 27% by member state.' },
      { t: 'Paying and financing', d: '<b>India:</b> the customer scans a <b>UPI QR code</b> at the counter. UPI and RuPay debit have carried no merchant fee since January 2020; a 0.4% fee on larger merchant payments was announced in September 2026 and then deferred. Phones are commonly bought on <b>EMI</b> (equated monthly instalments), often “no-cost”, from a finance company or card issuer at the counter. Merchants may not store card numbers; cards on file are tokens (RBI, since 1 October 2022). <b>US:</b> cards dominate, the merchant pays interchange, <b>PCI DSS</b> governs card data, and the operator finances the phone on an instalment plan on the monthly bill.' },
      { t: 'Infrastructure worth naming', d: '<b>ONDC</b> (Open Network for Digital Commerce) is an open protocol so that any buyer app can order from any seller app. <b>Account Aggregator</b> shares financial data with consent; <b>OCEN</b> is a protocol for lending flows. Logistics runs on firms such as Delhivery and Ekart and on India Post; addresses use a 6-digit <b>PIN code</b>. The peak is the <b>festive season</b> before Diwali (Big Billion Days, Great Indian Festival), not Black Friday.' }
    ],
    widget: 'cmp-retail-intro',
    terms: [
      ['MRP', 'Maximum retail price: the tax-inclusive price that must be printed on a pre-packaged product in India (Legal Metrology Act, 2009 and Packaged Commodities Rules, 2011). Selling above it is an offence; selling below it is normal.'],
      ['GST', 'Goods and Services Tax, India’s value-added tax since 1 July 2017. <b>CGST</b> goes to the centre and <b>SGST</b> to the state on a sale inside one state; <b>IGST</b> applies when the place of supply is in another state.'],
      ['GSTIN', 'GST identification number, 15 characters: 2-digit state code, the 10-character PAN of the business, an entity number, the letter Z, a check character. A firm has one GSTIN per state.'],
      ['HSN', 'Harmonised System of Nomenclature code: the customs-style product code that decides the GST rate and must appear on invoices. Mobile phones are under heading 8517.'],
      ['Kirana', 'A small neighbourhood grocery shop, family run. “General trade” in Indian retail vocabulary; chains are “modern trade”.'],
      ['Quick commerce', 'Delivery in roughly 10 to 30 minutes from dark stores (small warehouses closed to walk-in customers) placed inside neighbourhoods.'],
      ['EMI', 'Equated monthly instalment. “No-cost EMI” means the brand or retailer pays the interest to the lender (a subvention), so the customer repays only the price.'],
      ['GCC', 'Global capability centre: the in-house technology and operations centre of a foreign company in India. US retailers run large ones in Bengaluru, Chennai and Hyderabad.']
    ]
  },
  visual: {
    title: 'Market switcher and “same phone, three tax systems” calculator',
    caption: 'Pick two markets to read the same ten rows side by side. Then use the calculator: choose a price, a US tax rate, an Indian sale type and an EU country, and compare what the customer pays and how the tax is derived. All arithmetic is done in whole cents or paise with half-up rounding. Rules are as of December 2026.'
  },
  gotchas: [
    { trap: 'Treating MRP like a US list price', why: 'MSRP in the US is a manufacturer’s suggestion with no legal force. MRP in India is a legal ceiling printed on the pack, inclusive of all taxes. A system that adds tax on top of MRP, or lets a store override the price above MRP, breaks the law on every sale.', fix: 'Model two different fields: a legal ceiling (India) and a reference price (US). Selling price ≤ MRP is a hard validation in India. Tax is backed out of the selling price, not added to it.' },
    { trap: 'Choosing IGST because the customer lives in another state', why: 'For goods handed over at a counter, the place of supply is where the goods are when delivery happens: the store. A visitor from Karnataka buying in a Mumbai store is charged CGST + SGST of Maharashtra. IGST arises when the goods are shipped to an address in another state, or for a registered business buyer billed in another state.', fix: 'Derive the tax type from the supplier’s state (first two digits of its GSTIN) and the place of supply determined by the delivery rule, not from the customer’s home address or phone number.' },
    { trap: 'Computing each GST head separately and expecting the total to equal the MRP', code: `MRP 59,999.00 at 18%  ->  taxable 50,846.61
CGST 9% = 4,576.19   SGST 9% = 4,576.19   sum 59,998.99   (one paisa short)
IGST 18% = 9,152.39                       sum 59,999.00`, lang: 'text', why: 'The taxable value is rounded once when it is backed out, and each tax head is rounded again. Two half-rate heads can round differently from one full-rate head, so the same phone differs by a paisa between an in-state and an out-of-state invoice.', fix: 'Decide one rounding policy, apply it per line, and carry the difference in an explicit round-off line so that invoice total = amount collected. Test with prices ending in 99.' },
    { trap: 'Hard-coding “UPI is free for the merchant”', why: 'Zero merchant discount rate on UPI and RuPay debit has been policy since 1 January 2020, funded partly by a government incentive. In September 2026 the government published a framework for a 0.4% fee on person-to-merchant UPI payments above ₹2,000 at larger merchants, due 15 October 2026. It was deferred before the start date, and on 22 December 2026 the government told Parliament it remained deferred with no new date.', fix: 'Keep fees in a table by payment method, merchant category, ticket size and effective date. Read the current NPCI circular and finance ministry notice before quoting.' },
    { trap: 'Assuming the marketplace is the seller', why: 'Under India’s foreign investment rules (Press Note 2 of 2018, in force from 1 February 2019) a foreign-funded e-commerce firm may run a <b>marketplace</b> but may not own the inventory it sells to Indian consumers. The legal seller, the GSTIN on the invoice and the party owing the tax is the third-party seller. A July 2026 change allows the inventory model for <b>exports only</b>.', fix: 'Model platform, seller and fulfilment location as separate parties. The invoice is issued in the seller’s name and series; the platform issues its own invoice to the seller for commission.' },
    { trap: 'Reusing US address and number formats', why: 'A ZIP code has 5 digits (or 9 with ZIP+4); an Indian PIN code has 6 and never starts with 0. Indian addresses are often free text with a landmark, and house numbers are not unique along a street. Amounts group as 3 then 2s: 1,23,45,678. The financial year runs April to March, so “FY26” ended on 31 March 2026.', fix: 'Validate per country. Store the delivery location as text plus PIN plus coordinates. Format money with the locale (<code>en-IN</code>). Label every period with its end date.' },
    { trap: 'Quoting the figures on this page from memory', why: 'Revenues, store counts, tax slabs, fee policy and IPO status all move. Several changed during 2026 alone: the UPI fee framework, the export rule for inventory e-commerce, Flipkart’s domicile, the store counts of every chain named here.', fix: 'Refresh from the sources in the last interview answer: company results (annual reports and quarterly releases), the Census quarterly e-commerce release, GST Council and CBIC notifications, NPCI statistics, DPIIT press notes. Say the period with every number.' }
  ],
  scenarios: [
    { title: 'Invoices are one paisa short of the amount collected', symptom: 'After go-live in India, the daily reconciliation between payments collected and invoice totals shows thousands of differences of ₹0.01, all on in-state sales of items with prices ending in 99. Interstate online orders match.', cause: 'The tax engine backs the taxable value out of the tax-inclusive price, then computes CGST and SGST separately at 9% each and rounds each to the paisa. For ₹59,999 the two heads sum to ₹9,152.38 while the single IGST head gives ₹9,152.39. The customer paid ₹59,999.00; the invoice adds up to ₹59,998.99.', fix: 'Treat the collected amount as fixed. Compute the heads, sum the invoice, and post the remainder to a round-off line that is part of the invoice. Reconcile on the invoice grand total including round-off. Add property tests over all prices in a range.', fixCode: `BigDecimal roundOff = collected.subtract(taxable.add(cgst).add(sgst));   // -0.01 .. +0.01
if (roundOff.abs().compareTo(new BigDecimal("0.01")) > 0) throw new IllegalStateException("tax maths wrong");
invoice.addLine(Line.roundOff(roundOff));                                // grand total == collected`, lang: 'java' },
    { title: 'Returns after a tax rate change refund the wrong tax', symptom: 'On 22 September 2025 many GST rates fell. A week later, finance finds that returns of goods sold before that date are being credited at the new, lower rate, so the tax reversed does not match the tax originally paid, and customers get a few rupees less than they paid.', cause: 'The return flow looked up the tax rate by product and today’s date. A return is a reversal of a specific earlier invoice. The credit note must mirror the rate, tax heads and amounts of the original invoice, whatever the rate is today.', fix: 'Link every credit note line to its original invoice line and copy the tax breakdown from it. Use the effective-dated rate table only for new sales. The same rule holds for a US sales-tax rate change or an EU VAT change.' },
    { title: 'Online order invoiced with the wrong tax type after a reroute', symptom: 'A phone ordered by a customer in Karnataka was first allocated to a warehouse in Karnataka and invoiced with CGST + SGST. Stock ran out and the order was shipped from a warehouse in Maharashtra. The GST return for Maharashtra now has a shipment with no matching invoice, and the e-way bill does not agree with the invoice.', cause: 'The invoice was generated at order time from the planned fulfilment node. In India the supplier’s GSTIN is per state, so changing the shipping state changes the legal supplier registration, the invoice series and the tax type (now IGST, because supplier state and place of supply differ).', fix: 'Generate the tax invoice at dispatch from the node that actually ships. If the node changes after invoicing, cancel the invoice (and its IRN and e-way bill where applicable) and issue a new one from the new state’s series. Keep order, shipment and invoice as separate records.' },
    { title: 'Festive sale: customers debited, orders not confirmed', symptom: 'In the first hour of a festive sale, a share of UPI payments end with the customer’s bank account debited but the order page showing “payment failed”. Customers pay again and receive two phones, or none. Support volume spikes.', cause: 'The payment callback from the acquirer arrived late or not at all under peak load, and the order service treated a timeout as failure. A UPI payment has three outcomes from the merchant’s side: success, failure and <b>pending</b>. Pending must be resolved by a status check, not guessed.', fix: 'Give every payment attempt an idempotency key tied to the order. On timeout, keep the order in a pending state, hold the stock, and poll the status API until a final answer; refund automatically if the order was cancelled meanwhile. Reconcile daily against the acquirer’s settlement file, which usually arrives the next working day.', fixCode: `-- attempts with no final state after 15 minutes: status-check queue, never "assume failed"
select attempt_id, order_id, gateway_ref
from   payment_attempt
where  state = 'PENDING' and created_at < now() - interval '15 minutes';`, lang: 'sql' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A phone box is printed “MRP ₹59,999.00 (incl. of all taxes)”. GST on phones is 18%. What does this print: the taxable value and the GST inside the price?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal mrp = new BigDecimal("59999.00");          // printed on the box, tax included
        BigDecimal rate = new BigDecimal("18");               // GST % on mobile phones
        BigDecimal taxable = mrp.multiply(new BigDecimal("100"))
                .divide(new BigDecimal("100").add(rate), 2, RoundingMode.HALF_UP);
        BigDecimal gst = mrp.subtract(taxable);
        System.out.println(taxable + " " + gst);
    }
}`, lang: 'java', options: ['50846.61 9152.39', '49199.18 10799.82', '50846.61 10799.82', '59999.00 10799.82'], answer: 0, run: true, expect: '50846.61 9152.39', explain: 'Tax-inclusive means price = taxable × 1.18, so taxable = 59,999 × 100 / 118 = 50,846.6102, rounded to 50,846.61. The GST is the remainder, 9,152.39. The common mistake is 18% of the MRP (10,799.82): that treats the price as tax-exclusive.' },
    { kind: 'predict', q: 'Same phone, taxable value ₹50,846.61. Sold over the counter (CGST 9% + SGST 9%) and shipped to another state (IGST 18%). Each head is rounded to the paisa. What prints?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal pct(BigDecimal base, String p) {
        return base.multiply(new BigDecimal(p)).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        BigDecimal taxable = new BigDecimal("50846.61");      // backed out of MRP 59999.00 at 18%
        BigDecimal cgst = pct(taxable, "9"), sgst = pct(taxable, "9");
        BigDecimal igst = pct(taxable, "18");
        System.out.println("intra " + cgst + "+" + sgst + " total " + taxable.add(cgst).add(sgst));
        System.out.println("inter " + igst + " total " + taxable.add(igst));
    }
}`, lang: 'java', options: ['intra 4576.19+4576.19 total 59998.99\ninter 9152.39 total 59999.00', 'intra 4576.20+4576.19 total 59999.00\ninter 9152.39 total 59999.00', 'intra 4576.19+4576.19 total 59998.99\ninter 9152.38 total 59998.99', 'intra 4576.20+4576.20 total 59999.01\ninter 9152.39 total 59999.00'], answer: 0, run: true, expect: 'intra 4576.19+4576.19 total 59998.99\ninter 9152.39 total 59999.00', explain: '9% of 50,846.61 is 4,576.1949, which rounds down to 4,576.19, twice. 18% is 9,152.3898, which rounds up to 9,152.39. The in-state invoice is one paisa short of the MRP the customer paid. Real invoices carry a round-off line for exactly this.' },
    { kind: 'predict', q: 'Reliance Retail reported gross revenue of ₹3,70,026 crore for FY2026. One crore is 10,000,000. What prints?', code: `public class Main {
    // Indian grouping: last three digits, then groups of two
    static String indian(long n) {
        String s = Long.toString(n);
        if (s.length() <= 3) return s;
        String last3 = s.substring(s.length() - 3), rest = s.substring(0, s.length() - 3);
        StringBuilder sb = new StringBuilder();
        while (rest.length() > 2) {
            sb.insert(0, "," + rest.substring(rest.length() - 2));
            rest = rest.substring(0, rest.length() - 2);
        }
        return rest + sb + "," + last3;
    }
    public static void main(String[] a) {
        long crore = 10_000_000L;
        long revenueCrore = 370_026L;                 // Rs 3,70,026 crore
        System.out.println(indian(revenueCrore) + " crore");
        System.out.println(indian(revenueCrore * crore));
        System.out.println(String.format("%,d", revenueCrore * crore));
    }
}`, lang: 'java', options: ['3,70,026 crore\n37,00,26,00,00,000\n3,700,260,000,000', '370,026 crore\n3,700,260,000,000\n3,700,260,000,000', '3,70,026 crore\n3,70,02,60,00,00,000\n3,700,260,000,000', '3,70,026 crore\n37,00,26,00,00,000\n370,026,000,000'], answer: 0, run: true, expect: '3,70,026 crore\n37,00,26,00,00,000\n3,700,260,000,000', explain: '370,026 crore × 10<sup>7</sup> = 3.70026 × 10<sup>12</sup> rupees: about ₹3.7 trillion, or ₹3.70 lakh crore. Indian grouping keeps the last three digits together and then groups by two. In production use <code>NumberFormat.getInstance(new Locale("en", "IN"))</code> rather than a hand-written formatter.' },
    { kind: 'predict', q: 'A US store in New York City sells a phone at a shelf price of $799.99. State sales tax is 4%, and city plus transit-district tax is 4.875%. What prints: the tax and the amount the customer pays?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal price = new BigDecimal("799.99");          // shelf price, before tax
        BigDecimal state = new BigDecimal("4.000");           // New York State %
        BigDecimal local = new BigDecimal("4.875");           // New York City + transit district %
        BigDecimal tax = price.multiply(state.add(local))
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        System.out.println(tax + " " + price.add(tax));
    }
}`, lang: 'java', options: ['71.00 870.99', '70.99 870.98', '65.31 799.99', '32.00 831.99'], answer: 0, run: true, expect: '71.00 870.99', explain: '799.99 × 8.875% = 70.9991, which rounds to 71.00, and the customer pays 870.99. The tax is on top of the shelf price. Option 3 is what a tax-inclusive market would do: back 8.875% out of 799.99.' },
    { kind: 'predict', q: 'A store’s GSTIN is the well-known sample 27AAPFU0939F1ZV (state code 27 is Maharashtra, 29 is Karnataka). What prints?', code: `public class Main {
    record Gstin(String state, String pan, char entity, char check) {
        static Gstin parse(String g) {
            if (g.length() != 15 || g.charAt(13) != 'Z') throw new IllegalArgumentException(g);
            return new Gstin(g.substring(0, 2), g.substring(2, 12), g.charAt(12), g.charAt(14));
        }
    }
    static String taxType(String supplierGstin, String placeOfSupplyState) {
        return Gstin.parse(supplierGstin).state().equals(placeOfSupplyState) ? "CGST+SGST" : "IGST";
    }
    public static void main(String[] a) {
        String store = "27AAPFU0939F1ZV";                    // sample GSTIN, state 27 = Maharashtra
        System.out.println(Gstin.parse(store).pan());
        System.out.println(taxType(store, "27"));            // counter sale in the Mumbai store
        System.out.println(taxType(store, "29"));            // online order shipped to Karnataka
    }
}`, lang: 'java', options: ['AAPFU0939F\nCGST+SGST\nIGST', '27AAPFU093\nCGST+SGST\nIGST', 'AAPFU0939F\nIGST\nCGST+SGST', 'AAPFU0939F1\nCGST+SGST\nCGST+SGST'], answer: 0, run: true, expect: 'AAPFU0939F\nCGST+SGST\nIGST', explain: 'Characters 3 to 12 of a GSTIN are the PAN of the business. The first two digits are the state of registration. Same state as the place of supply means CGST + SGST; different state means IGST.' },
    { kind: 'concept', q: 'A customer from Bengaluru (Karnataka) walks into a store in Mumbai (Maharashtra), buys a phone and carries it out. Which GST applies?', options: ['CGST + SGST of Maharashtra, because the goods were delivered at the store', 'IGST, because the customer lives in another state', 'SGST of Karnataka only', 'No GST: it is an interstate export'], answer: 0, explain: 'For goods handed over without movement by the supplier, the place of supply is where the goods are at delivery: the store. The customer’s home state is irrelevant for an over-the-counter consumer sale. IGST would apply if the store shipped the phone to Karnataka.' },
    { kind: 'concept', q: 'A foreign-funded online marketplace in India wants to buy 50,000 phones from a brand and sell them to Indian consumers in its own name during the festive sale. Under the rules as of December 2026, can it?', options: ['No. Foreign investment is not permitted in the inventory model for domestic sales; it may only run a marketplace for third-party sellers', 'Yes, up to 51% of its catalogue', 'Yes, since the July 2026 press note allowed the inventory model', 'Yes, if each phone costs more than ₹50,000'], answer: 0, explain: 'Press Note 2 of 2018 confines foreign-funded e-commerce to the marketplace model: it may not own the inventory or influence prices. Press Note 3 of 2026 (23 July 2026) opened the inventory model only for exports of goods made in India. Domestic sales must be by independent sellers on the platform.' },
    { kind: 'scenario', q: 'Your US point-of-sale service stores <code>unit_price</code> and computes <code>tax = unit_price × rate(zip)</code>. You must launch the same service in India and Germany. What is the smallest correct change to the model?', options: ['Add a per-market flag for whether prices include tax, back tax out when they do, and key rates by jurisdiction, product tax code and effective date', 'Set the Indian and German tax rate to 0 and load tax-inclusive prices', 'Convert all prices to USD and keep the logic', 'Add 18% for India and 19% for Germany on top of the listed price'], answer: 0, explain: 'India and the EU show tax-inclusive prices, so tax is derived by dividing, not multiplying. The rate depends on the product’s tax code (HSN in India), the jurisdiction and the date. Setting the rate to zero loses the tax breakdown the invoice must show; adding tax on top overcharges and, in India, breaches the MRP.' }
  ],
  interview: [
    { q: 'You worked on retail systems for a US operator. What is the first thing you would have to change to run them in India?', a: '<p>If you have not worked for a US operator, say so and answer from what you have studied.</p><p>The price and tax model. In the US the catalogue holds a pre-tax price and the till adds state and local sales tax from the store’s location. In India the box carries a tax-inclusive <b>MRP</b> that is a legal ceiling, so the engine starts from the selling price and <b>backs out</b> GST, then splits it into CGST and SGST for an in-state sale or IGST for a shipment to another state.</p><p>After that: payments (UPI QR and EMI instead of cards and operator instalments), the invoice (GSTIN, HSN code, a consecutive serial number per financial year, e-invoice IRN for business buyers), identifiers (PIN code, EAN, GSTIN per state) and the calendar (April to March, festive peak in September to November).</p>', lvl: 'core', fu: 'What stays the same? The cart, serialised inventory with IMEI, reservation, returns as reversals of an original sale, end-of-day reconciliation, idempotent payment handling.' },
    { q: 'Explain CGST, SGST and IGST with a worked example.', a: '<p>GST is one tax with a shared rate. On a sale <b>inside a state</b> half goes to the centre (CGST) and half to the state (SGST). When the <b>place of supply is in another state</b>, the full rate is charged as IGST and the centre passes the state share to the destination state.</p><p>A phone with MRP ₹59,999 at 18%: taxable value 59,999 × 100 / 118 = ₹50,846.61. In-state: CGST ₹4,576.19 + SGST ₹4,576.19. Interstate: IGST ₹9,152.39. The one-paisa difference between 9,152.38 and 9,152.39 is rounding and goes to a round-off line.</p>', lvl: 'core', fu: 'How do you know the state? Supplier: first two digits of its GSTIN. Place of supply: the delivery location for shipped goods, the store for counter sales.' },
    { q: 'How does US sales tax differ in system terms from VAT or GST?', a: '<ul><li><b>Where it sits:</b> sales tax is added on top at checkout; VAT and GST are inside the displayed price.</li><li><b>Who sets it:</b> 45 states and DC plus thousands of cities, counties and districts; rates and product rules differ by exact address. GST and VAT have a handful of national rates by product class.</li><li><b>Stages:</b> sales tax is charged once, on the final retail sale; resale purchases are exempt by certificate. GST and VAT are charged at every stage and each business deducts the tax it paid on inputs (input tax credit).</li><li><b>Remote sales:</b> since the 2018 <i>Wayfair</i> ruling a state can require a seller with no physical presence to collect its tax once sales into the state pass a threshold (economic nexus).</li><li><b>Phones:</b> several US states tax a discounted or financed phone on its full price at the point of sale, even when the customer pays monthly.</li></ul>', lvl: 'core' },
    { q: 'How do people pay for and finance a phone in India compared with the US?', a: '<p><b>US:</b> the operator sells the phone on an equipment instalment plan, typically interest-free over 24 to 36 months on the monthly bill, often with bill credits tied to staying on a plan. Up-front payments are by card. See <a href="tel-devices-credit-fraud.html">devices, credit and fraud</a>.</p><p><b>India:</b> the operator is usually not involved. The customer pays the retailer by UPI or card, or takes an <b>EMI</b>: a finance company such as Bajaj Finance (which reported more than 242,000 active distribution points for FY2026) or a card issuer approves a loan at the counter in minutes and pays the retailer; the brand often funds the interest so the customer sees “no-cost EMI”. Buy-now-pay-later products work the same way for smaller tickets. The phone is unlocked and the SIM is bought separately, mostly prepaid.</p>', lvl: 'core', fu: 'What does that do to the data model? The sale has a third party: lender, loan reference, subvention paid by brand, and a settlement from the lender to reconcile.' },
    { q: 'What must an Indian tax invoice contain, and what are e-invoice and e-way bill?', a: '<ul><li><b>Tax invoice:</b> supplier name, address and GSTIN; a consecutive serial number of at most 16 characters, unique within the financial year; date; buyer details (and GSTIN for a business buyer); HSN code, quantity, taxable value; rate and amount of each tax head; place of supply.</li><li><b>E-invoice:</b> for business-to-business invoices of firms with turnover above ₹5 crore (since 1 August 2023), the invoice data is reported to a government Invoice Registration Portal, which returns an <b>IRN</b> (invoice reference number) and a signed QR code. Consumer invoices are not e-invoices.</li><li><b>E-way bill:</b> an electronic document generated before goods worth more than ₹50,000 move by road, rail or air; it carries the invoice reference and vehicle details. States may set their own limits for movement within the state.</li></ul><p>In the US there is no national invoice format: a receipt shows the tax as a line and the retailer files returns per state.</p>', lvl: 'deep' },
    { q: 'What are the foreign investment rules for retail in India and why do engineers care?', a: '<ul><li><b>Single-brand retail</b> (Apple, IKEA): up to 100% foreign ownership, with a local-sourcing condition above 51%.</li><li><b>Multi-brand retail</b> (a supermarket): up to 51% with government approval and conditions that each state must accept; in practice almost unused, which is why Walmart’s Indian business is wholesale plus Flipkart.</li><li><b>E-commerce:</b> 100% allowed in the <b>marketplace</b> model; not allowed in the <b>inventory</b> model for domestic sales. Press Note 2 of 2018 added that a marketplace may not sell goods of companies it has a stake in or controls inventory of, may not mandate exclusivity and may not influence prices. Press Note 3 of 2026 (23 July 2026) allows the inventory model solely for exports.</li></ul><p>Engineers care because it fixes the party model: platform, seller, logistics provider and payment aggregator are separate legal entities with separate invoices, GSTINs and settlements. Indian-owned retailers such as Reliance Retail and Tata are not bound by these limits and can hold inventory online.</p>', lvl: 'deep', fu: 'Check the current consolidated FDI policy and DPIIT press notes before quoting; this area is under review.' },
    { q: 'What is ONDC?', a: '<p>The <b>Open Network for Digital Commerce</b> is a not-for-profit company set up at the initiative of India’s Department for Promotion of Industry and Internal Trade. It does not run a marketplace. It publishes a <b>protocol</b> (based on the open Beckn specification) and a registry so that independent <b>buyer apps</b>, <b>seller apps</b> and <b>logistics providers</b> can interoperate: search, select, order, pay, fulfil and settle are standard message exchanges. The idea is the UPI pattern applied to commerce: unbundle the platform.</p><p>Traction: ONDC reported passing 500 million cumulative transactions in July 2026, a large part of them mobility and public-transport tickets rather than retail orders; published monthly figures are inconsistent, so quote the cumulative number with its date. Related open rails: <b>Account Aggregator</b> (consented sharing of financial data, regulated by the RBI) and <b>OCEN</b> (a protocol for embedding lending).</p>', lvl: 'deep' },
    { q: 'Compare the consumer-protection and data rules a retail system must respect.', a: '<ul><li><b>India:</b> Consumer Protection Act, 2019; the E-Commerce Rules, 2020 (show seller details, country of origin, total price and return policy; appoint a grievance officer; no price manipulation); the Central Consumer Protection Authority’s 2023 guidelines listing 13 prohibited <b>dark patterns</b> such as drip pricing and basket sneaking; the Legal Metrology rules on MRP. No general statutory right to return goods bought in a store; the retailer’s stated policy applies. Data: the Digital Personal Data Protection Act, 2023, with rules notified in November 2025 and the main obligations applying from about May 2027.</li><li><b>US:</b> the FTC Act’s ban on unfair or deceptive practices, plus state laws. No federal right of return. The FTC’s “click-to-cancel” rule was struck down by a court in July 2025 and rulemaking restarted in 2026. Data: no general federal law; California’s CCPA/CPRA and comparable laws in a growing number of states. Card data: PCI DSS.</li><li><b>EU:</b> a 14-day right of withdrawal for distance sales, a two-year legal guarantee, price-indication rules, and GDPR since 25 May 2018.</li></ul>', lvl: 'core' },
    { q: 'What device-specific rules does a phone retailer face in India?', a: '<ul><li><b>IMEI registration:</b> since 1 January 2023 every phone’s IMEI must be registered on the telecom department’s ICDR portal before first sale, whether made in India or imported.</li><li><b>CEIR and Sanchar Saathi:</b> a central equipment identity register lets a user block a lost or stolen phone across all operators. A late-2025 order to pre-install the Sanchar Saathi app was withdrawn on 3 December 2025.</li><li><b>BIS:</b> phones need registration with the Bureau of Indian Standards against the safety standard before sale.</li><li><b>KYC for SIMs:</b> a SIM activation needs identity verification of the subscriber; see <a href="tel-subscriber-lifecycle.html">subscriber lifecycle</a>.</li><li><b>Made in India:</b> import duties and the production-linked incentive scheme since 2020 mean most phones sold in India are assembled locally; that shapes pricing and supply.</li></ul><p>US counterparts: FCC equipment authorisation, operator unlocking commitments, stolen-device blocklists shared through the GSMA.</p>', lvl: 'deep' },
    { q: 'Why do offline phone retailers and online platforms fight in India, and what is AIMRA?', a: '<p>Independent and chain stores earn a thin margin on phones. Brands have launched some models as online exclusives and platforms have discounted deeply in festive sales, sometimes below the price at which stores can buy. Offline retailers say this is predatory and discriminatory. The <b>All India Mobile Retailers Association (AIMRA)</b> represents them publicly: it has written to the commerce ministry, the Competition Commission of India (CCI) and the consumer authority, and has asked for action against specific brands and platforms. Separately, a CCI investigation reported in 2024 found that large platforms had favoured selected sellers and brands with exclusive launches.</p><p>For a system designer the lesson is channel conflict: price parity, model exclusivity, territory rules and dealer margin schemes are business rules that the pricing and commission engines must encode per channel.</p>', lvl: 'core', fu: 'How is this different from US dealer conflict? In the US the operator controls price and pays the dealer commission; in India the retailer owns the stock and the brand controls the price ceiling.' },
    { q: 'Which Indian and global employers value telecom-retail systems experience, and what should you learn first?', a: '<ul><li><b>Retailers and their technology arms:</b> Reliance Retail and Jio Platforms, Tata Digital (Croma, BigBasket), DMart, Aditya Birla; Flipkart, Amazon India, Meesho; Blinkit (Eternal), Swiggy, Zepto.</li><li><b>Operators:</b> Jio, Bharti Airtel, Vodafone Idea, which run stores, distributor networks and recharge systems.</li><li><b>Global capability centres of US retailers:</b> Walmart Global Tech (Bengaluru, Chennai), Target in India (Bengaluru, about 5,700 people per 2026 press reports), Lowe’s India (Bengaluru, over 4,200). These build systems for the US business, so US retail knowledge transfers directly.</li><li><b>Payments and retail technology:</b> PhonePe, Razorpay, Pine Labs, Paytm, Juspay, NPCI; logistics firms such as Delhivery; lenders such as Bajaj Finance.</li></ul><p><b>Learn first:</b> GST (inclusive pricing, place of supply, invoice rules), UPI flows and reconciliation, EMI and subvention, the marketplace party model, PIN-code serviceability and cash on delivery, the festive calendar. For a GCC role, deepen US specifics instead: sales-tax engines, 4-5-4 calendar, card payments.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in late December 2026. The full documents were not opened: the two official pages I tried to open directly (the Census release and the finance ministry FAQ) were not reachable from the authoring environment. Several counts come from trade press or third-party trackers, marked below. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><ul><li><a href="https://www.census.gov/retail/ecommerce.html" target="_blank" rel="noopener">US Census Bureau, Quarterly Retail E-Commerce Sales</a>: Q3 2026, e-commerce $347.3 billion of $1,941.9 billion total retail sales, 17.9%. An earlier release gave Q2 2026 as 17.1%; check which series (adjusted or not) you quote.</li><li><a href="https://corporate.walmart.com/news/2026/02/19/walmart-releases-q4-fy26-earnings" target="_blank" rel="noopener">Walmart Q4 FY26 earnings release</a> and <a href="https://corporate.walmart.com/news/2026/04/23/walmart-releases-2026-annual-report-and-proxy-statement" target="_blank" rel="noopener">2026 annual report release</a>: revenue and store count, year ended 31 January 2026.</li><li><a href="https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Fourth-Quarter-Results/default.aspx" target="_blank" rel="noopener">Amazon fourth-quarter 2025 results</a>: 2025 net sales and AWS.</li><li><a href="https://www.sec.gov/Archives/edgar/data/0000909832/000090983226000084/costex9918-k92426.htm" target="_blank" rel="noopener">Costco Q4 and fiscal 2026 results (8-K)</a>: year ended 30 August 2026.</li><li><a href="https://corporate.target.com/press/release/2026/03/target-corporation-reports-fourth-quarter-and-full-year-2025-earnings" target="_blank" rel="noopener">Target full-year 2025 earnings</a>: year ended 31 January 2026.</li><li><a href="https://s204.q4cdn.com/864376893/files/doc_financials/2026/q4/10K-FY26.pdf" target="_blank" rel="noopener">Best Buy FY26 Form 10-K</a>: revenue, year ended 31 January 2026. Apple’s worldwide store count is from <a href="https://www.mappr.co/apple-stores-by-country/" target="_blank" rel="noopener">a third-party map</a> (mid-2026).</li><li><a href="https://www.fox9.com/news/verizon-sell-nearly-300-stores-cut-500-jobs-restructuring" target="_blank" rel="noopener">Press report on Verizon store sales</a>, July 2026. AT&amp;T publishes channels but I found no official store count.</li><li><a href="https://relianceretail.com/our-business.html" target="_blank" rel="noopener">Reliance Retail, our business</a> and <a href="https://www.ril.com/ar2025-26/retail.html" target="_blank" rel="noopener">Reliance Industries annual report 2025-26, retail</a>: FY2026. The website gives ₹3,70,026 crore, the annual report ₹3,71,085 crore.</li><li><a href="https://www.angelone.in/news/stocks/avenue-supermarts-q4-fy26-results-net-profit-rises-19-percent-yoy-to-rs-657-crore-revenue-jumps-to-rs-17684-crore" target="_blank" rel="noopener">Avenue Supermarts Q4 FY26 coverage</a>, <a href="https://www.freepressjournal.in/business/trent-reports-19701-crore-fy26-revenue-with-18-growth-expands-store-network" target="_blank" rel="noopener">Trent FY26 coverage</a>, <a href="https://www.adityabirla.com/media/press-releases/abfrl-posts-16-revenue-growth-in-q4fy26-led-by-strong-double-digit-growth-in-pantaloons-tmrw/" target="_blank" rel="noopener">Aditya Birla Fashion and Retail Q4 FY26 release</a>: 31 March 2026. Croma’s 500+ stores is from a company press release carried by <a href="https://theprint.in/economy/croma-opens-500th-store-in-chennai/2137952" target="_blank" rel="noopener">ThePrint</a>.</li><li><a href="https://techcrunch.com/2026/03/09/flipkart-moves-its-headquarters-back-to-india-ahead-of-ipo/" target="_blank" rel="noopener">TechCrunch on Flipkart’s move to India</a> (March 2026); <a href="https://www.business-standard.com/markets/news/meesho-ipo-listing-brings-windfall-gain-shares-debut-with-46-premium-125121000217_1.html" target="_blank" rel="noopener">Business Standard on Meesho’s listing</a> (10 December 2025); <a href="https://yourstory.com/2026/07/zepto-rs-1000-cr-pre-ipo-round-prepublic-listing-delayed" target="_blank" rel="noopener">YourStory on Zepto’s delayed listing</a> (mid-2026). IPO status changes quickly.</li><li><a href="https://www.apple.com/in/newsroom/2026/02/apple-borivali-opens-in-mumbai-this-thursday-february-26/" target="_blank" rel="noopener">Apple newsroom, Apple Borivali</a> (sixth store, February 2026) and <a href="https://www.deccanherald.com/technology/apple-kukatpally-indias-seventh-apple-store-opens-in-hyderabad-2-4248967" target="_blank" rel="noopener">Deccan Herald on the seventh store in Hyderabad</a> (December 2026, single source).</li><li><a href="https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202594628401.pdf" target="_blank" rel="noopener">Press Information Bureau note on the GST reform</a> and <a href="https://www.business-standard.com/economy/news/gst-overhaul-smartphone-prices-unchanged-18-per-cent-tax-125090400788_1.html" target="_blank" rel="noopener">Business Standard on phones staying at 18%</a>: effective 22 September 2025. E-invoice and e-way bill thresholds from <a href="https://tallysolutions.com/business-guides/e-invoicing-compliance-rules-in-2026/" target="_blank" rel="noopener">a vendor guide</a>; confirm on the GST portal.</li><li><a href="https://financialservices.gov.in/sites/default/files/2026-09/FAQs---Merchant-Discount-Rate--MDR--on-Select-UPI--P2M--Transactions_0.pdf" target="_blank" rel="noopener">Department of Financial Services FAQ on MDR for select UPI transactions</a> (15 September 2026) and <a href="https://www.medianama.com/2026/12/223-npci-defers-upi-mdr-implementation-deferred/" target="_blank" rel="noopener">MediaNama on the deferral</a> (December 2026).</li><li><a href="https://www.ey.com/en_in/technical/alerts-hub/2026/09/dpiit-permits-foreign-investment-in-export-oriented" target="_blank" rel="noopener">EY alert on DPIIT Press Note 3 of 2026</a>: inventory e-commerce for exports. The single-brand, multi-brand and marketplace rules are long-standing policy stated from general knowledge; check the consolidated FDI policy.</li><li><a href="https://ondc.org/pages/about-us.html" target="_blank" rel="noopener">ONDC, about us</a>: cumulative transactions, July 2026.</li><li><a href="https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf" target="_blank" rel="noopener">Press Information Bureau note on the DPDP Rules, 2025</a>; <a href="https://www.gibsondunn.com/ftc-restarts-negative-option-rulemaking-after-eighth-circuit-vacatur-enforcement-under-rosca-continues/" target="_blank" rel="noopener">Gibson Dunn on the FTC negative-option rule</a>.</li><li><a href="https://sancharsaathi.gov.in/" target="_blank" rel="noopener">Sanchar Saathi portal</a> (IMEI registration and CEIR) and <a href="https://techcrunch.com/2025/12/03/after-intense-backlash-india-pulls-mandate-to-pre-install-government-app-on-smartphones/" target="_blank" rel="noopener">TechCrunch on the withdrawn pre-install order</a>.</li><li><a href="https://www.businesstoday.in/latest/economy/story/with-kiranas-still-on-top-is-value-grocery-the-next-big-e-commerce-opportunity-535169-2026-06-05" target="_blank" rel="noopener">Business Today on kirana share of grocery</a> (June 2026) and <a href="https://www.ibef.org/uploads/industry/Infrographics/large/Retail-Infographic-August-2026.pdf" target="_blank" rel="noopener">IBEF retail infographic</a> (August 2026): market structure estimates, which differ by source.</li><li><a href="https://www.bajajfinserv.in/finance-digital-annual-report-fy26/fy2026-highlights.html" target="_blank" rel="noopener">Bajaj Finance FY2026 highlights</a>; <a href="https://yourstory.com/enterprise-story/2026/08/target-in-india-global-capability-hub" target="_blank" rel="noopener">YourStory on Target in India</a> (August 2026). Lowe’s India headcount is from trade press.</li></ul><p>Not sourced and therefore left without a number: store counts of Poorvika, Vijay Sales, Jio and Airtel; the share of cash on delivery; quick-commerce dark-store counts (trackers differ).</p>', lvl: 'core' }
  ],
  code: [
    { title: 'One tax engine, three markets (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** What the engine is told. The price is whatever the market shows on the tag. */
record SaleLine(BigDecimal tagPrice, String productTaxCode, String sellerRegion, String placeOfSupply) {}

record TaxPart(String head, BigDecimal rate, BigDecimal amount) {}

/** Result: the customer pays "total"; the invoice shows taxable, parts and any round-off. */
record TaxResult(BigDecimal taxable, List<TaxPart> parts, BigDecimal roundOff, BigDecimal total) {}

sealed interface TaxModel permits AddOnSalesTax, InclusiveSplitGst, InclusiveVat {
    TaxResult apply(SaleLine line, BigDecimal ratePct);          // rate looked up by region, code and date

    static BigDecimal pct(BigDecimal base, BigDecimal ratePct) {
        return base.multiply(ratePct).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }
    static BigDecimal backOut(BigDecimal gross, BigDecimal ratePct) {
        return gross.multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(100).add(ratePct), 2, RoundingMode.HALF_UP);
    }
}

/** US: tag price is before tax; the tax of the location is added on top. */
record AddOnSalesTax() implements TaxModel {
    public TaxResult apply(SaleLine l, BigDecimal ratePct) {
        BigDecimal tax = TaxModel.pct(l.tagPrice(), ratePct);
        return new TaxResult(l.tagPrice(), List.of(new TaxPart("SALES_TAX", ratePct, tax)),
                             BigDecimal.ZERO, l.tagPrice().add(tax));
    }
}

/** India: tag price includes GST. Same state -> CGST + SGST, otherwise IGST. Total stays the tag price. */
record InclusiveSplitGst() implements TaxModel {
    public TaxResult apply(SaleLine l, BigDecimal ratePct) {
        BigDecimal taxable = TaxModel.backOut(l.tagPrice(), ratePct);
        List<TaxPart> parts;
        if (l.sellerRegion().equals(l.placeOfSupply())) {
            BigDecimal half = ratePct.divide(BigDecimal.valueOf(2));
            BigDecimal each = TaxModel.pct(taxable, half);
            parts = List.of(new TaxPart("CGST", half, each), new TaxPart("SGST", half, each));
        } else {
            parts = List.of(new TaxPart("IGST", ratePct, TaxModel.pct(taxable, ratePct)));
        }
        BigDecimal sum = parts.stream().map(TaxPart::amount).reduce(taxable, BigDecimal::add);
        return new TaxResult(taxable, parts, l.tagPrice().subtract(sum), l.tagPrice());
    }
}

/** EU: tag price includes VAT of the member state; one head. */
record InclusiveVat() implements TaxModel {
    public TaxResult apply(SaleLine l, BigDecimal ratePct) {
        BigDecimal net = TaxModel.backOut(l.tagPrice(), ratePct);
        return new TaxResult(net, List.of(new TaxPart("VAT", ratePct, l.tagPrice().subtract(net))),
                             BigDecimal.ZERO, l.tagPrice());
    }
}

// new InclusiveSplitGst().apply(new SaleLine(new BigDecimal("59999.00"), "8517", "27", "27"), new BigDecimal("18"))
//   -> taxable 50846.61, CGST 4576.19, SGST 4576.19, roundOff 0.01, total 59999.00`, note: 'The cart never knows which country it is in. It asks the market’s tax model, which decides whether to add or back out, how many heads to produce and where the rounding difference goes.' },
    { title: 'Rates and invoice series as data (SQL)', lang: 'sql', code: `-- Every number that differs by place and changes by announcement lives in a table.
create table tax_rate (
  jurisdiction     text    not null,      -- 'US-NY-NYC', 'IN', 'DE'
  product_tax_code text    not null,      -- HSN heading in India, tax category elsewhere; '*' = default
  effective_from   date    not null,
  rate_pct         numeric(6,3) not null,
  price_includes_tax boolean not null,
  source           text    not null,
  primary key (jurisdiction, product_tax_code, effective_from)
);

insert into tax_rate values
 ('IN',        '8517', '2020-04-01', 18.000, true,  'GST Council: mobile phones 12% -> 18%'),
 ('IN',        '8517', '2025-09-22', 18.000, true,  'GST slab reform: phones unchanged'),
 ('DE',        '*',    '2021-01-01', 19.000, true,  'German standard VAT rate'),
 ('US-NY-NYC', '*',    '2009-08-01',  8.875, false, 'NY State 4% + NYC 4.5% + MCTD 0.375%; verify dates'),
 ('US-OR',     '*',    '1900-01-01',  0.000, false, 'Oregon has no sales tax');

-- the rate for a sale on a given day: most specific code, latest effective date
create function rate_on(j text, code text, d date) returns tax_rate language sql stable as $$
  select * from tax_rate
  where  jurisdiction = j and product_tax_code in (code, '*') and effective_from <= d
  order  by (product_tax_code = code) desc, effective_from desc
  limit  1 $$;

-- India: one gap-free invoice series per registration (GSTIN) and financial year (April to March)
create table invoice_series (
  gstin          char(15) not null,
  financial_year char(7)  not null,       -- '2026-27'
  prefix         text     not null,       -- e.g. 'MH27/'
  last_number    bigint   not null default 0,
  primary key (gstin, financial_year, prefix),
  check (length(prefix) <= 8)             -- whole number must fit 16 characters
);

-- allocate the next number inside the invoice transaction (row lock gives a gap-free sequence)
update invoice_series set last_number = last_number + 1
where  gstin = '27AAPFU0939F1ZV' and financial_year = '2026-27' and prefix = 'MH27/'
returning prefix || lpad(last_number::text, 8, '0') as invoice_no;

-- a credit note copies the tax lines of the invoice it reverses; it never looks up today's rate
create table credit_note_line (
  credit_note_id   bigint not null,
  original_line_id bigint not null references invoice_line,   -- rate and heads come from here
  quantity         int    not null,
  primary key (credit_note_id, original_line_id)
);`, note: 'A database sequence can leave gaps after a rollback, which is why the series uses a locked counter row. US receipts have no such rule; the table still works there with a store-level prefix.' },
    { title: 'Market profile: the rest of the differences (Java)', lang: 'java', code: `import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.Month;
import java.util.Locale;
import java.util.regex.Pattern;

/** Everything a checkout needs to know about a market that is not a rate. */
record MarketProfile(String country, Locale locale, Pattern postalCode, int productCodeDigits,
                     Month fiscalYearStart, boolean stickerIsLegalCeiling) {

    static final MarketProfile US = new MarketProfile("US", Locale.US,
            Pattern.compile("\\\\d{5}(-\\\\d{4})?"), 12, Month.FEBRUARY, false);       // ZIP, UPC-A, retail year
    static final MarketProfile IN = new MarketProfile("IN", new Locale("en", "IN"),
            Pattern.compile("[1-9]\\\\d{5}"), 13, Month.APRIL, true);                 // PIN, EAN-13, MRP
    static final MarketProfile DE = new MarketProfile("DE", Locale.GERMANY,
            Pattern.compile("\\\\d{5}"), 13, Month.JANUARY, false);                   // PLZ, EAN-13

    boolean validPostalCode(String s) { return postalCode.matcher(s).matches(); }

    String money(long minorUnits) {                       // 12345678900 paise -> ₹12,34,56,789.00
        return NumberFormat.getCurrencyInstance(locale).format(minorUnits / 100.0);
    }

    /** Label of the financial year containing d, by its END year: India FY2026 = Apr 2025 .. Mar 2026. */
    int fiscalYear(LocalDate d) {
        if (fiscalYearStart == Month.JANUARY) return d.getYear();
        return d.getMonthValue() >= fiscalYearStart.getValue() ? d.getYear() + 1 : d.getYear();
    }

    void checkPrice(java.math.BigDecimal selling, java.math.BigDecimal sticker) {
        if (stickerIsLegalCeiling && selling.compareTo(sticker) > 0)
            throw new IllegalArgumentException("selling price above MRP");
    }
}
// MarketProfile.IN.fiscalYear(LocalDate.of(2026, 3, 31)) -> 2026;  of(2026, 4, 1) -> 2027
// Real US retailers use a 52/53-week 4-5-4 calendar ending near 31 January, not a month boundary:
// keep fiscal periods in a calendar table and use this method only as a default.`, note: 'Display formatting may use a double; every stored and computed amount stays in minor units or BigDecimal. The US February start is an approximation of the retail year.' }
  ]
});
