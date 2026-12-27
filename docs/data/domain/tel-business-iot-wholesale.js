IA.register({
  track: 'domain',
  slug: 'tel-business-iot-wholesale',
  title: 'Business, IoT & wholesale',
  tagline: 'The same network is sold three more ways. To <b>companies</b>, by negotiated contract and a tree of accounts. To <b>machines</b>, by the hundred thousand, each worth little and expected to run for ten years. To <b>other operators</b>, by the unit, settled between finance teams. In all three the hard parts are agreements, hierarchies and reconciliation rather than radio.',
  tldr: {
    problem: 'Consumer systems assume one person, one bill, one price list. A company with 4,000 lines in 60 cost centres, a meter fleet in 12 countries, or a partner brand that provisions its own customers breaks each of those assumptions. Teams that bolt these on as “big accounts” end up with spreadsheets between the contract and the bill, and money leaks in the gap.',
    model: '<b>Business</b>: a <b>party hierarchy</b> (who belongs to whom) with a <b>contract</b> attached at the top and prices, discounts and data pools inherited downwards; bills can be raised at any level. <b>IoT</b>: a <b>fleet</b> of SIMs, each a small state machine, run through APIs, rules and alerts rather than by people. <b>Wholesale</b>: usage counted by both sides, priced by a <b>rate deck</b>, compared, disputed within a tolerance and <b>settled net</b>.',
    hook: 'For each deal ask: who <b>signs</b>, who <b>uses</b>, who <b>pays</b>, and who <b>supports</b>? In consumer they are one person. In business, IoT and wholesale they are usually four different parties, and the data model has to keep them apart.',
    facts: [
      { v: '180 kHz vs 1.4 MHz', l: 'carrier width of NB-IoT and of LTE-M (Cat-M1). The narrow one reaches deeper on tiny amounts of data; the wider one supports handover while moving, and voice in principle' },
      { v: 'SGP.32', l: 'the GSMA specification for remote management of eSIMs in IoT devices without a screen or user; version 1.3 is dated May 2026' },
      { v: '0.2 cent / min', l: 'EU cap, in euro cents, on what one operator may charge another for ending a call on its mobile network (since 2024, under review in 2026). The US has moved to “bill and keep” for most such traffic' }
    ]
  },
  intro: {
    what: 'Operators split business customers by size: <b>SMB</b> (small and medium business: near-consumer plans, self-service), <b>enterprise</b> (negotiated prices, account managers, many services) and <b>government and public safety</b> (framework contracts, priority access, strict procurement and security rules). <b>IoT</b> connects meters, vehicles, card terminals, trackers and alarms. <b>Wholesale</b> sells capacity to other communication companies: <b>MVNOs</b> that sell under their own brand, roaming partners, and operators that exchange calls (<b>interconnect</b>). Basics of MVNOs are on <a href="tel-how-telecom-works.html">How a mobile operator works</a>.',
    analogy: { icon: '🏢', title: 'Renting out one building', text: 'Consumer is a hotel: a price on the door, one guest, one bill. Enterprise is an office lease: a negotiated contract, a floor plan of departments, one invoice to head office with a breakdown per floor. IoT is renting ten thousand lockers: each is nearly worthless, nobody visits, and all the effort goes into knowing which are used, broken or stolen. Wholesale is letting whole floors to another landlord who puts up his own sign; you meet once a month to compare meter readings.' },
    steps: [
      { t: 'Qualify and price', d: 'Sales configures a solution (lines, devices, data pool, private network, circuits at certain sites), prices it against rules and margin floors, and gets a discount <b>approved</b>. The tool is <b>CPQ</b>: configure, price, quote. Fixed access needs a site check first, see <a href="tel-broadband-field-service.html">Home broadband &amp; field service</a>.' },
      { t: 'Contract', d: 'The signed agreement fixes term, committed volume or spend, price list, <b>SLA</b>, ramp-up, who may order, and what happens at the end. It becomes data: rate and discount tables with start and end dates, not a PDF that billing has to interpret.' },
      { t: 'Build the hierarchy', d: 'Parent company, subsidiaries, departments, cost centres, then lines. Decide at which nodes invoices are raised, where <b>tax exemption</b> certificates apply, who is an administrator, and which prices are inherited.' },
      { t: 'Bulk order', d: 'Hundreds or thousands of lines come in as a file or API call. Each row is validated and becomes its own order item, so that 990 good rows are not held up by 10 bad ones. Devices arrive pre-enrolled in the company’s <b>MDM</b> (mobile device management) and configure themselves at first power-on.' },
      { t: 'Run', d: 'Joiners, movers and leavers feed changes daily. For IoT, a <b>connectivity management platform</b> activates, suspends and watches SIMs and raises alerts. For MVNOs, partner APIs provision subscribers and return usage.' },
      { t: 'Rate and bill', d: 'Usage is pooled across lines, contract discounts apply, charges are split by cost centre, and one consolidated invoice goes to the right entity, often through the customer’s purchasing system with a purchase order number.' },
      { t: 'Settle with partners', d: 'Both sides count the same traffic, apply the <b>rate deck</b>, exchange statements, compare. Differences under a tolerance are accepted, larger ones become a <b>dispute</b>. The net amount is paid.' },
      { t: 'Renew or exit', d: 'Before the end date: compare commitment with real use, renegotiate, or port numbers and move devices away. Auto-renewal terms and co-termination of lines added later are where customers and systems disagree.' }
    ],
    widget: 'tel-business-iot-wholesale-intro',
    terms: [
      ['CPQ', 'Configure, price, quote: tool that builds a valid solution and a price, with approval rules for discounts.'],
      ['MSA / order form', 'Master service agreement with general terms, and the individual orders placed under it.'],
      ['pooled plan', 'All lines’ data allowances form one bucket; overage is charged only when the whole pool is used.'],
      ['MDM / zero-touch', 'Software that manages company devices, and enrolment at first start using the device’s serial registered in advance by the seller.'],
      ['private network', 'A mobile network for one site or company, with its own radios and often its own core, on licensed, shared or local spectrum.'],
      ['CMP', 'Connectivity management platform: portal, APIs and rules for a SIM fleet.'],
      ['private APN', 'A named data gateway only for one customer, giving fixed or private IP addresses and a direct tunnel to the company instead of open internet.'],
      ['permanent roaming', 'A device that lives abroad on a foreign SIM. Restricted by law or by contract in several countries.'],
      ['light / full MVNO', 'Light: brand, sales and care on the host’s systems. Full: own core, SIM range and numbering, buying only radio access.'],
      ['rate deck', 'The table of wholesale prices by service, destination, volume tier and date.'],
      ['interconnect', 'The link and the agreement by which operators pass calls and messages to each other.'],
      ['clearing house', 'A third party that validates usage files between many roaming partners (data clearing) and nets the payments (financial clearing).']
    ]
  },
  visual: {
    title: 'Pooled data against individual plans',
    caption: 'Ten employees on one contract. Choose the data allowance per line and draw a new month of usage. On individual plans every line above its own allowance pays overage, while others leave data unused. In a pool the unused data covers the heavy users first. The bars show use per line, the tiles both totals. Prices are illustrative and shown under the chart.'
  },
  gotchas: [
    { trap: 'Hanging every line directly under one company account', why: 'A flat list cannot answer who pays for this line, which discount applies to a subsidiary, or who may order. The customer reorganises twice a year, and each time somebody edits 4,000 rows.', fix: 'Model the hierarchy as nodes with a parent and <b>effective dates</b>. Lines attach to a node. Prices, tax status and permissions resolve by walking up to the first node that defines them. Moving a department is then one row, and last month’s invoice still shows last month’s tree.' },
    { trap: 'Leaving contract terms in documents', why: 'If a discount of 18% after 2,000 lines lives in a PDF, billing starts at list price and account managers correct it by hand with credits, every month, for years. This is the largest leak in enterprise telecom, in both directions.', fix: 'Turn terms into structured rates with dates and conditions when the contract is signed, and test the first invoice against the quote before it goes out. A language model can extract terms and compare them with the billing set-up, with a person confirming; it should point at the clause for each value.' },
    { trap: 'All-or-nothing bulk orders', why: 'One duplicate serial number in row 731 rejects the file of 1,000. The customer’s staff fix it, send the full file again, and lines that did go through are ordered twice.', fix: 'Validate the whole file first and return every error at once. Then process rows separately with a key of customer order number + row reference. Re-sending the file completes what is missing and repeats nothing. Report counts: received, accepted, rejected, done.' },
    { trap: 'Reading “tier price” loosely', why: '“2.00 up to 200, then 1.50, above 500 1.00” can mean that each slice has its own price, or that the whole volume gets the last price reached. On 600 units that is 950 or 600.', fix: 'Name the rule in the rate deck: <b>graduated</b> (per slice) or <b>volume</b> (all units). Put a worked example with numbers in the contract annex, and use it as a unit test.' },
    { trap: 'Treating IoT SIMs like phones', why: 'A meter sends 200 KB a day and must live ten years on a battery; a consumer lifecycle would suspend it for inactivity. Tens of thousands of devices may also reconnect at the same second after an outage and flood the network’s signalling.', fix: 'Separate products and policies: no inactivity cease, alerts by profile rather than by fixed limit, random back-off in device firmware, bulk operations with rate limits. Lock a SIM to its device’s IMEI so that a stolen SIM does not end up in a hotspot.' },
    { trap: 'Assuming one global SIM works everywhere for ever', why: 'Some countries ban or limit permanent roaming, some partners forbid it by contract, and networks are switched off: 2G and 3G in many places, and in the US AT&amp;T announced the end of its NB-IoT network for early 2025 while others kept theirs. A device in the ground cannot be swapped cheaply.', fix: 'Record country, network technology and roaming age per SIM and alert before a limit. Use eSIM with a local profile where needed (SGP.32). Choose modules with more than one technology. Have each country’s rule checked; public sources contradict each other on the details.' },
    { trap: 'Reconciling wholesale only on money', why: 'Two statements that agree to 0.3% can hide a wrong rate that cancels against missing usage. The error appears later when volumes shift.', fix: 'Compare in order: number of records, volume, then rate, then amount, by day and service. Agree on time zone, rounding (per call second or per minute) and cut-off for late records before the first month.' },
    { trap: 'Giving an MVNO partner the retail interface', why: 'Retail APIs show data that a partner must not see, assume retail prices, and change whenever the shop does. A partner’s migration script can also exhaust capacity shared with your own stores.', fix: 'A separate partner API with its own tenant id on every record, quotas, versioning, a sandbox and test numbers. Block cross-tenant reads in the database, not only in code. Treat competitive information as confidential inside the company as well: wholesale staff know partners’ volumes, retail must not.' }
  ],
  scenarios: [
    { title: 'The tracker that streamed video', symptom: 'A logistics customer with 8,000 tracker SIMs gets a bill thirty times higher than usual. Almost all of it comes from 14 SIMs.', diagnose: 'Usage per SIM against the fleet’s profile: normal 20 MB a month, these 14 at hundreds of GB. The IMEI on those SIMs changed three weeks ago.', cause: 'SIMs were taken out of devices and used in home routers. The only alert was on the total of the pool, which was large.', fix: 'Lock each SIM to its IMEI, or alert on change. Alert per SIM at a multiple of its own profile, and suspend automatically above a hard cap. Use a private APN that only reaches the customer’s servers, so a stolen SIM is worthless. Agree in the contract who carries such cost.' },
    { title: 'After the reorganisation nobody can read the invoice', symptom: 'A company moves three departments between subsidiaries on the 12th. The next invoice shows them in both places, and one subsidiary loses its tax exemption.', cause: 'The change overwrote the parent field. The bill run used today’s tree for the whole month, and the exemption certificate was attached to the department instead of to the legal entity.', fix: 'Date the hierarchy, split charges at the change date or agree that moves take effect at the next cycle, and attach certificates to the legal entity and its jurisdiction with an expiry date. Simulate the invoice before a bulk move is confirmed.' },
    { title: 'MVNO month end does not match', symptom: 'The host bills for 1,020 TB. The partner measured 1,000 TB. The contract accepts 1%.', cause: 'Three effects: the host counts by UTC and the partner by local time (a timing difference that cancels next month), the partner’s feed lost one hour, and the host included test SIMs.', fix: 'Difference is 2%, outside tolerance: pay the undisputed part, open a dispute with evidence for the 20 TB within the agreed days. Compare per day and hour to find the shape of the gap: a constant share suggests counting rules, one block suggests a lost file, a list of SIMs suggests scope. Then fix the feed and the exclusion list.' },
    { title: 'Zero-touch phones ask for an unknown login', symptom: 'An IT manager unboxes 300 phones for a new warehouse. Half of them start up as normal consumer phones.', cause: 'Zero-touch enrolment depends on serial numbers being registered to the customer by the seller. A replacement batch was shipped from another warehouse and its serials were not uploaded.', fix: 'Make “serials registered” a step of the order that must confirm before shipping, driven by the actual scan at packing. Compare shipped with enrolled each night. Tell the customer before the parcel arrives, not after.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five lines each have a 10 GB plan at 30. Usage is 2, 4, 9, 12 and 18 GB. Overage is 5 per GB. Print the total on individual plans, the total when the same 50 GB is pooled, and the GB left in the pool.', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        int[] gb = {2, 4, 9, 12, 18};
        int allowance = 10;
        BigDecimal fee = new BigDecimal("30"), perGb = new BigDecimal("5");
        BigDecimal base = fee.multiply(BigDecimal.valueOf(gb.length));
        int over = 0, used = 0;
        for (int g : gb) { over += Math.max(0, g - allowance); used += g; }
        int pool = allowance * gb.length;
        BigDecimal single = base.add(perGb.multiply(BigDecimal.valueOf(over)));
        BigDecimal pooled = base.add(perGb.multiply(BigDecimal.valueOf(Math.max(0, used - pool))));
        System.out.println(single + " " + pooled + " " + Math.max(0, pool - used));
    }
}`, options: ['200 150 5', '150 150 5', '200 175 0', '225 150 5'], answer: 0, run: true, expect: '200 150 5', explain: 'Two lines exceed their plan by 2 and 8 GB: 10 × 5 = 50 on top of 150. Together the five use 45 of 50 GB, so the pool has no overage. Pooling does not make data cheaper; it stops paying for one person’s peak while another person’s allowance expires. Operators therefore price pools a little higher.' },
    { kind: 'predict', q: 'An MVNO used 600 TB this month. The rate deck, with amounts in thousands, says 2.00 per TB up to 200 TB, 1.50 from 200 to 500 and 1.00 above 500. Print the charge under the graduated rule, under the volume rule, and what the volume rule gives for 500 TB.', code: `import java.math.BigDecimal;

public class Main {
    record Tier(int from, int to, String rate) {}
    static final Tier[] DECK = { new Tier(0, 200, "2.00"), new Tier(200, 500, "1.50"), new Tier(500, Integer.MAX_VALUE, "1.00") };

    static BigDecimal graduated(int units) {
        BigDecimal sum = BigDecimal.ZERO;
        for (Tier t : DECK) {
            int slice = Math.max(0, Math.min(units, t.to()) - t.from());
            sum = sum.add(new BigDecimal(t.rate()).multiply(BigDecimal.valueOf(slice)));
        }
        return sum;
    }
    static BigDecimal volume(int units) {
        for (Tier t : DECK) if (units <= t.to()) return new BigDecimal(t.rate()).multiply(BigDecimal.valueOf(units));
        throw new IllegalStateException();
    }
    public static void main(String[] a) {
        System.out.println(graduated(600) + " " + volume(600) + " " + volume(500));
    }
}`, options: ['950.00 600.00 750.00', '600.00 950.00 750.00', '950.00 600.00 500.00', '1200.00 600.00 750.00'], answer: 0, run: true, expect: '950.00 600.00 750.00', explain: 'Graduated: 200 × 2 + 300 × 1.5 + 100 × 1 = 950. Volume: everything at the last price, 600. Notice the cliff in the volume rule: 500 units cost 750 while 600 cost 600, so a partner just under a threshold has a reason to push traffic. Both rules are common; the contract must say which.' },
    { kind: 'predict', q: 'Two operators exchange calls. A sends B 1,200,000 minutes and B sends A 900,000, at 0.002 per minute both ways. B’s count of A’s traffic is 1,212,000. Differences up to 0.5% are accepted at the invoicing party’s figure; above that, only the sender’s own figure is paid for now. What does A pay net, and is there a dispute?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal rate = new BigDecimal("0.002");
        BigDecimal aCount = new BigDecimal("1200000"), bCount = new BigDecimal("1212000"), back = new BigDecimal("900000");
        BigDecimal diffPct = bCount.subtract(aCount).multiply(new BigDecimal("100"))
                .divide(aCount, 2, RoundingMode.HALF_UP);
        boolean dispute = diffPct.compareTo(new BigDecimal("0.50")) > 0;
        BigDecimal minutes = dispute ? aCount : bCount;
        BigDecimal net = minutes.subtract(back).multiply(rate).setScale(2, RoundingMode.HALF_UP);
        System.out.println(net + " " + diffPct + "% " + (dispute ? "DISPUTE" : "OK"));
    }
}`, options: ['624.00 1.00% OK', '600.00 1.00% DISPUTE', '2400.00 1.00% DISPUTE', '600.00 0.99% OK'], answer: 1, run: true, expect: '600.00 1.00% DISPUTE', explain: 'The counts differ by 12,000 minutes, 1.00%. That is above 0.5%, so A pays on its own figure: (1,200,000 − 900,000) × 0.002 = 600, and the remaining 24 is disputed. Paying the undisputed part on time is normal practice and keeps the relationship and the credit limit intact.' },
    { kind: 'concept', q: 'A water company needs 300,000 meters in cellars, each sending a few hundred bytes a day, for over ten years on a battery. Which access fits, and what is the main risk?', options: ['5G with a premium slice; cost', 'NB-IoT for deep coverage at very low rates; the risk is that the chosen network is switched off or not available in every region during the life of the meter', 'Wi-Fi; passwords', 'LTE-M because meters need handover'], answer: 1, explain: 'Meters do not move and send almost nothing, which suits NB-IoT, where available. LTE-M suits trackers, wearables and anything needing firmware downloads or mobility. Either way, support commitments in the contract and modules that can use both reduce the risk of a stranded fleet.' },
    { kind: 'concept', q: 'What does SGP.32 add compared with the consumer eSIM model (SGP.22)?', options: ['Faster data', 'A remote manager (eIM) that tells devices without a user or screen to download, enable or delete profiles, in bulk', 'Free roaming', 'A physical card'], answer: 1, explain: 'In the consumer model a person confirms the download on the phone. A meter has no person. SGP.32 puts an IoT profile assistant (IPA) in the device or eSIM and an eSIM IoT remote manager (eIM) on the server side. It is intended to succeed the older machine-to-machine model (SGP.02), whose integrations tied fleets closely to one operator.' },
    { kind: 'concept', q: 'A subsidiary has a tax exemption certificate. Where in the model does it belong?', options: ['On the invoice template', 'On the legal entity, per tax jurisdiction and type, with validity dates, and it is resolved when tax is calculated', 'On each phone line', 'In the notes of the account manager'], answer: 1, explain: 'Exemptions belong to a legal entity, cover certain taxes in certain places, and expire. Attached to lines they are lost at every move. Exempt from sales tax does not mean exempt from every telecom fee. Keep the document as evidence for audits.' },
    { kind: 'concept', q: 'Which partner can switch its host network most easily, and why?', options: ['A light MVNO: it has less equipment', 'A full MVNO: its SIMs, subscriber data and core are its own, so it can add another radio partner without replacing customers’ SIMs', 'A reseller: it has a brand', 'All the same'], answer: 1, explain: 'A light MVNO’s SIMs and numbers sit in the host’s systems; leaving means new SIM profiles for everybody. A full MVNO keeps the identity (its own network code and keys) and only changes the access agreement. That independence is what it pays for by running a core.' }
  ],
  interview: [
    { q: 'How do SMB, enterprise and government customers differ for the systems?', a: '<ul><li><b>SMB</b>: standard offers, online or in store, one level of account, credit check on the business and often on the owner.</li><li><b>Enterprise</b>: negotiated prices, contract terms, hierarchies, several sites and countries, SLA, purchase orders, invoices in the customer’s format, delegated administrators, integration with their procurement and HR systems.</li><li><b>Government and public safety</b>: framework contracts and tenders, budget years, priority and pre-emption for emergency services, security clearance and data-location rules, long retention for audit.</li></ul>The volume of accounts falls and the number of exceptions per account rises along that line. Systems succeed when an exception is data and not code.', lvl: 'core' },
    { q: 'How would you model an enterprise account hierarchy?', a: 'Separate three things that look alike: the <b>legal</b> tree (who signs and is taxed), the <b>billing</b> tree (who receives which invoice) and the <b>organisational</b> tree (cost centres, managers). A node has a type, a parent, valid-from and valid-to. Lines attach to an organisational node; that node points to a billing node; the billing node belongs to a legal entity. Prices and permissions resolve upwards to the nearest definition. Store a path or use a recursive query. Forbid cycles. Every change is effective-dated, so a past invoice can be reproduced.', fu: 'What about one employee paying privately for a second line? A split-billing rule on the line, with its own billing node; do not mix payers on a node.', lvl: 'deep' },
    { q: 'What does CPQ do, and where does it fail?', a: 'It guides a seller to a <b>valid</b> configuration, prices it with list, contract and volume rules, checks margin, routes unusual discounts for approval, and produces a quote with an expiry date. On acceptance the quote becomes orders and contract terms without retyping. It fails when the catalog behind it is not the one billing uses, when approvals happen by email outside it, and when the quote is a document rather than structured lines. TM Forum has a Quote API (TMF648) next to ordering. A good test: raise the first invoice from the quote in a sandbox and compare.', lvl: 'core' },
    { q: 'How do you process a bulk order for 5,000 lines?', a: 'Accept the file and give it an id. Validate everything and return all errors with row numbers. After confirmation, create one order item per row with a natural key, and feed them at a rate that number assignment, SIM and network provisioning can bear, leaving capacity for retail. Track counters per state. Rows fail separately and can be repaired and re-run. Group shipments by site. Number porting in bulk needs a project: the old operator’s account data must match, and cut-over is planned by site and time. At the end, reconcile: ordered = active + failed + cancelled, and only then is the order complete.', lvl: 'deep' },
    { q: 'How do pooled data plans work and how is pool overage shared out?', a: 'Lines contribute their allowance to a pool on the contract; usage draws from it. At cycle end overage = max(0, total used − pool). It then has to be charged to someone: to a central account, in proportion to each line’s use above its own contribution, or in proportion to use. The rule belongs in the contract. Real-time counters on the pool warn at 75%, 90% and 100%. Edge cases: lines that join or leave mid-cycle, foreign roaming outside the pool, one line that eats the pool (set a cap per line).', lvl: 'core' },
    { q: 'Private 5G, slicing, or a normal business plan: how do you choose?', a: '<b>Private network</b>: own radios on site, traffic stays local, tuned coverage in a port, mine or factory. It costs a project and needs spectrum: from the operator, a local licence in some countries, or a shared band such as CBRS in the US, which has three tiers of access under an automatic spectrum manager and whose future rules were under debate in 2026. <b>Slice</b>: a logical part of the public network with agreed quality; needs a standalone 5G core and compatible devices; works across a wide area. <b>Business plan</b>: best effort with higher priority; enough for most phones and laptops. Decide on area, need for local control, delay and reliability target, and who will run it. See <a href="tel-network-for-engineers.html">The network for app engineers</a>.', lvl: 'deep' },
    { q: 'What does an IoT connectivity management platform do?', a: 'It is the control room for a SIM fleet. <b>Lifecycle</b>: ordered, test-ready, active, suspended, retired, with billing rules per state, because a device may sit in a box for months. <b>Connectivity</b>: private APN, fixed IP, allowed countries and technologies. <b>Visibility</b>: last connection, data today, IMEI, network, error codes; reset a connection remotely. <b>Rules</b>: act when usage, location or device changes. <b>APIs and events</b>, because the customer’s own software is the real user. <b>Cost</b>: move each SIM to the cheapest plan for its use at month end. Design for bulk, for events rather than polling, and for one customer’s script not harming others.', lvl: 'core' },
    { q: 'NB-IoT or LTE-M?', a: 'Both are low-power variants of LTE. <b>NB-IoT</b>: 180 kHz carrier, tens of kilobits in practice, very deep coverage, not designed for handover, no voice. <b>LTE-M</b>: 1.4 MHz, up to about 1 Mbit/s at best, handover, firmware updates in reasonable time, voice possible where the operator supports it. Both offer <b>PSM</b> (the device sleeps and is unreachable) and <b>eDRX</b> (it listens rarely), which trade reachability for battery. Consequences for software: a command to a sleeping device waits, so design with queues and desired state rather than with request and reply. Check actual availability per country and operator, since networks open and close.', lvl: 'deep' },
    { q: 'What is permanent roaming and how do you avoid the problem?', a: 'A device sold with a foreign SIM that stays in the country. Regulators object because of licensing, tax, emergency and identity rules; visited operators because they carry load with little revenue. Rules differ: several countries prohibit it, some set a time limit, and published guides contradict each other for countries such as Brazil and India, so it needs a legal check per market. Solutions: a local profile through eSIM (SGP.32), a multi-IMSI SIM, or a contract with a local operator. In systems: store country and first-seen date per SIM, and raise a case before a limit.', lvl: 'deep' },
    { q: 'How do you onboard an MVNO technically?', a: '<ol><li>Agree on the model: light, full or in between; who does SIMs, numbers, porting, care, emergency address, lawful requests.</li><li>Set up a tenant: brand code, number and SIM ranges, catalogue of wholesale products, credit limit.</li><li>Open APIs in a sandbox: activate, change, suspend, swap SIM, port, query usage, coverage and device check, events back to the partner.</li><li>Usage feeds: near real time for partner’s balance control, daily files as the billing basis.</li><li>Test end to end, including failures and volume, then a friendly-user phase.</li><li>Trouble tickets and known issues through an interface, so that outages reach the partner’s care team.</li><li>Month-end trial settlement before launch.</li></ol>Afterwards: version the API, announce changes, measure parity between partner and retail activation times.', lvl: 'deep' },
    { q: 'Explain interconnect and roaming settlement, and the role of clearing.', a: '<b>Interconnect</b>: operator A hands a call to B and may owe a termination charge. Both keep records, exchange statements monthly, net and pay. In the EU the mobile charge is capped at 0.2 euro cent a minute; in the US most such traffic is “bill and keep”: each side bears its own cost. <b>Roaming</b>: the visited operator records usage and sends it to the home operator; a data clearing house validates and converts files, a financial clearing house nets positions between many partners and handles currency. The long-used format is GSMA’s TAP; Billing and Charging Evolution (BCE) lets partners settle on agreed aggregated volumes with detail kept for disputes, which suits IoT and discount deals. Retail rating of roaming is covered in <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.', lvl: 'deep' },
    { q: 'How do you run a wholesale dispute?', a: 'Define it before you need it: tolerance, deadline to raise, evidence required, escalation, interest, what is payable meanwhile. A dispute record links to statement lines, period, service, reason code (volume, rate, scope, duplicate, late) and amount. First compare aggregates by day to locate the gap, then exchange details only for that slice. Close with a credit note or acceptance, and record the root cause. Finance needs provisions for open disputes. Automate the comparison and the evidence pack; the decision stays with people.', lvl: 'core' },
    { q: 'Where would Python AI agents and Java services fit here?', a: 'Java and Postgres own what must be exact: hierarchy, rate decks, bulk order state, settlement. Agents help where people read documents and chase differences: extracting terms from contracts into a proposed rate table with a link to the clause, sorting bulk-order errors and drafting the corrected file, explaining a settlement gap from the daily comparison, answering an IT administrator’s question about their invoice within their own tenant. The agent proposes; a deterministic service validates and a person approves anything with money. Tenant isolation is enforced by the data layer using the session’s identity, never by the prompt.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'From search extracts read in December 2026. The documents themselves were not opened, so confirm before relying on a detail.<ul><li><a href="https://www.gsma.com/solutions-and-impact/technologies/esim/gsma_resources/sgp-32-v1-3" target="_blank" rel="noopener">GSMA SGP.32 v1.3</a> and <a href="https://rcrwireless.com/20250922/internet-of-things-4/sgp-32-esim-transform-iot" target="_blank" rel="noopener">RCR Wireless on SGP.32</a>: eIM and IPA.</li><li><a href="https://eur-lex.europa.eu/eli/reg_del/2021/654/oj/eng" target="_blank" rel="noopener">EU Regulation 2021/654</a>, and a <a href="https://data.consilium.europa.eu/doc/document/ST-5635-2026-INIT/en/pdf" target="_blank" rel="noopener">2026 Commission review paper</a>: termination rate caps.</li><li><a href="https://www.federalregister.gov/documents/2026/03/24/2026-05727/reforming-legacy-rules-for-an-all-ip-future-accelerating-network-modernization" target="_blank" rel="noopener">FCC proposal (March 2026)</a> to finish the move to bill and keep. A proposal, not a final rule.</li><li><a href="https://iot.telenor.com/iot-insights/lte-m-vs-nb-iot-guide-differences/" target="_blank" rel="noopener">Telenor on LTE-M and NB-IoT</a>; <a href="https://www.rcrwireless.com/20241120/internet-of-things-4/att-quits-nb-iot" target="_blank" rel="noopener">RCR Wireless on AT&amp;T NB-IoT (2024)</a>. The completion date of that shutdown was not confirmed.</li><li><a href="https://www.cullen-international.com/news/2026/02/IoT-regulation-in-the-Americas-diverges-on-roaming--authorisation-and-SIM-registration.html" target="_blank" rel="noopener">Cullen International (2026)</a>: roaming rules differ by country.</li><li><a href="https://www.gsma.com/get-involved/working-groups/interoperability-data-specifications-and-settlement-group/billing-and-charging-evolution" target="_blank" rel="noopener">GSMA Billing and Charging Evolution</a>.</li></ul>All prices and volumes in examples are invented for arithmetic.', lvl: 'core' }
  ],
  code: [
    { title: 'Resolve price and payer up the hierarchy (Postgres)', lang: 'sql', code: `CREATE TABLE org_node (
  node_id     bigint NOT NULL,
  parent_id   bigint,                               -- NULL at the top
  kind        text   NOT NULL CHECK (kind IN ('LEGAL','BILLING','COST_CENTRE')),
  name        text   NOT NULL,
  valid_from  date   NOT NULL,
  valid_to    date   NOT NULL DEFAULT 'infinity',
  PRIMARY KEY (node_id, valid_from)
);
CREATE TABLE contract_price (                       -- a price may be set at any node
  node_id bigint NOT NULL, product text NOT NULL, monthly numeric(10,2) NOT NULL,
  valid_from date NOT NULL, valid_to date NOT NULL DEFAULT 'infinity',
  PRIMARY KEY (node_id, product, valid_from)
);

-- For one line's cost centre on a given day: nearest price, nearest billing node, legal entity.
WITH RECURSIVE up AS (
  SELECT node_id, parent_id, kind, name, 0 AS distance
  FROM   org_node WHERE node_id = :cost_centre AND :day >= valid_from AND :day < valid_to
  UNION ALL
  SELECT p.node_id, p.parent_id, p.kind, p.name, u.distance + 1
  FROM   org_node p JOIN up u ON p.node_id = u.parent_id
  WHERE  :day >= p.valid_from AND :day < p.valid_to
    AND  u.distance < 20                            -- stop a cycle created by bad data
)
SELECT (SELECT cp.monthly FROM up JOIN contract_price cp USING (node_id)
        WHERE cp.product = :product AND :day >= cp.valid_from AND :day < cp.valid_to
        ORDER BY up.distance LIMIT 1)                                         AS monthly,
       (SELECT name FROM up WHERE kind = 'BILLING' ORDER BY distance LIMIT 1) AS invoice_to,
       (SELECT name FROM up WHERE kind = 'LEGAL'   ORDER BY distance LIMIT 1) AS taxed_as;`, note: 'Asking with a day, not with “now”, is what lets you reproduce the invoice of last March after two reorganisations. NULL as price means nobody agreed one: stop, do not fall back to list price silently.' },
    { title: 'Wholesale rating and settlement (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

enum TierRule { GRADUATED, VOLUME }

record Tier(BigDecimal upTo, BigDecimal rate) {}                 // upTo == null means no upper limit

record RateDeck(TierRule rule, List<Tier> tiers) {
    BigDecimal charge(BigDecimal units) {
        BigDecimal sum = BigDecimal.ZERO, from = BigDecimal.ZERO;
        for (Tier t : tiers) {
            boolean last = t.upTo() == null || units.compareTo(t.upTo()) <= 0;
            if (rule == TierRule.VOLUME) {
                if (last) return money(units.multiply(t.rate()));
                continue;
            }
            BigDecimal to = last ? units : t.upTo();
            sum = sum.add(to.subtract(from).multiply(t.rate()));
            if (last) return money(sum);
            from = t.upTo();
        }
        throw new IllegalArgumentException("rate deck has no open-ended tier");
    }
    static BigDecimal money(BigDecimal x) { return x.setScale(2, RoundingMode.HALF_UP); }
}

sealed interface Outcome {
    record Agreed(BigDecimal pay) implements Outcome {}
    record Disputed(BigDecimal payNow, BigDecimal disputed, BigDecimal differencePct) implements Outcome {}
}

final class Settlement {
    /** The seller invoices its own count. The buyer accepts inside the tolerance and otherwise pays its own count. */
    static Outcome settle(RateDeck deck, BigDecimal sellerUnits, BigDecimal buyerUnits, BigDecimal tolerancePct) {
        BigDecimal invoiced = deck.charge(sellerUnits);
        if (buyerUnits.signum() == 0)
            return sellerUnits.signum() == 0 ? new Outcome.Agreed(invoiced)
                                             : new Outcome.Disputed(BigDecimal.ZERO, invoiced, new BigDecimal("100.00"));
        BigDecimal diffPct = sellerUnits.subtract(buyerUnits).abs().multiply(new BigDecimal("100"))
                .divide(buyerUnits, 2, RoundingMode.HALF_UP);
        // A seller who under-counts is still paid what it asks for: nobody disputes in the other side's favour here.
        if (diffPct.compareTo(tolerancePct) <= 0 || sellerUnits.compareTo(buyerUnits) < 0)
            return new Outcome.Agreed(invoiced);
        BigDecimal own = deck.charge(buyerUnits);
        return new Outcome.Disputed(own, invoiced.subtract(own), diffPct);
    }
}`, note: 'With a volume rule the disputed amount can be negative near a threshold, because fewer units may cost more. Test such cases with the partner before signing.' },
    { title: 'IoT fleet watch (Postgres)', lang: 'sql', code: `CREATE TABLE sim (
  iccid text PRIMARY KEY, customer_id bigint NOT NULL,
  state text NOT NULL CHECK (state IN ('INVENTORY','TEST_READY','ACTIVE','SUSPENDED','RETIRED')),
  locked_imei text, profile_mb_month numeric(12,3) NOT NULL);
CREATE TABLE sim_day (
  iccid text NOT NULL REFERENCES sim, day date NOT NULL, mb numeric(14,3) NOT NULL,
  imei text, country char(2), PRIMARY KEY (iccid, day));
CREATE TABLE roaming_rule (country char(2) PRIMARY KEY, max_days int, source text NOT NULL, checked_on date NOT NULL);

SELECT s.customer_id, s.iccid,
       CASE
         WHEN s.locked_imei IS NOT NULL AND bool_or(d.imei IS DISTINCT FROM s.locked_imei AND d.imei IS NOT NULL)
              THEN 'SIM is in another device'
         WHEN sum(d.mb) > 5 * s.profile_mb_month
              THEN 'usage far above its own profile'
         WHEN bool_or(r.max_days IS NOT NULL) AND count(*) FILTER (WHERE r.country IS NOT NULL) > 0.8 * max(r.max_days)
              THEN 'close to a roaming time limit'
         WHEN s.state = 'ACTIVE' AND coalesce(max(d.day), date '1970-01-01') < current_date - 7
              THEN 'silent for a week'
       END AS alert
FROM sim s
LEFT JOIN sim_day d      ON d.iccid = s.iccid AND d.day > current_date - 30
LEFT JOIN roaming_rule r ON r.country = d.country
WHERE s.state IN ('ACTIVE','TEST_READY')
GROUP BY s.customer_id, s.iccid, s.locked_imei, s.profile_mb_month, s.state;`, note: 'Keep the country rules in a table with a source and a check date, since they change and differ. A 30-day window only sees limits up to about a month; long limits need a first-seen date per country.' }
  ]
});
