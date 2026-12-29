IA.register({
  track: 'domain',
  slug: 'sanc-export-controls',
  title: 'Export controls & licensing',
  tagline: 'Sanctions ask <b>who</b> you deal with. Export controls ask <b>what</b> leaves the country, <b>where</b> it goes, <b>who</b> will use it and <b>what for</b>. “Leaves the country” includes an e-mail with a drawing, a cloud folder and a code review with a foreign colleague.',
  tldr: {
    problem: 'A machine tool, a chip or a source file can be harmless in one place and prohibited in another. The parties may all be clean, and the shipment still needs a licence. Or the item is a plain bolt, and the end user makes it illegal.',
    model: 'Four questions in a fixed order. <b>What is it?</b> Classify the item (control list code, or not listed). <b>Where does it go?</b> Combine the control reasons with the destination. <b>Who gets it?</b> Entity and military end-user lists, ownership. <b>What will they do with it?</b> End use, red flags. Then: no licence needed, a licence exception, a licence, or stop. If there is a licence, <b>count</b> every shipment against it.',
    hook: '“Not on the control list” answers only the first question. The other three apply to every item, down to a screw.',
    facts: [
      { v: '25% / 10%', l: 'de minimis levels in the US rules: a foreign-made product with more controlled US content by value than this (10% for the most restricted destinations) is itself subject to US export rules. Some items have no such allowance' },
      { v: '10 categories × 5 groups', l: 'structure of the dual-use lists of the US and the EU: digits 0 to 9 for the technology area, letters A to E for equipment, test and production equipment, materials, software, technology' },
      { v: '10 January 2027', l: 'the date until which the US “50% Affiliates Rule” for the Entity List is currently suspended, as extended in November 2026. Check what followed' }
    ]
  },
  intro: {
    what: 'Export controls restrict the transfer of military and <b>dual-use</b> items: goods, software and technology that have both civil and military uses. They are goods-based, while sanctions are mostly party-based. In practice both checks run on the same order. The basics of HS codes and dual-use goods in container shipping are in <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>, and India’s SCOMET system in <a href="cmp-sanctions-trade.html">India &amp; peers compared</a>. This page explains how a licence decision is made and managed. It is an introduction for engineers and not legal advice.',
    analogy: { icon: '💊', title: 'A pharmacy, not a club door', text: 'Sanctions work like a banned-guest list at a door. Export controls work like a pharmacy. First you look up the product: free sale or on prescription. Then you look at the customer and the stated use. A prescription (licence) names the patient, the product and the amount, and every pack handed out is deducted from it. And the pharmacist must refuse even a free product if the customer says what he really wants to do with it.' },
    steps: [
      { t: 'Decide which rules apply', d: 'The exporting country’s rules, plus rules that follow the item. US-origin goods stay subject to US rules when they are <b>re-exported</b> from another country, and so are some foreign-made products with US content or made with US technology.' },
      { t: 'Classify the item', d: 'Compare its technical data with the control list. The result is a code such as <code>2B001</code>, or “subject to the rules but not listed” (EAR99 in the US). The manufacturer usually knows best. An engineer signs, not a sales clerk.' },
      { t: 'Check the destination', d: 'Each code has <b>reasons for control</b>, such as national security or non-proliferation. A country chart says for which countries that reason needs a licence. The same item can be free to one country and licensable to its neighbour.' },
      { t: 'Check the end user', d: 'Screen every party against the Entity List, the military end-user list and sanctions lists, and look at owners. These checks also apply to unlisted items.' },
      { t: 'Check the end use', d: 'Get a statement of what the item is for. Look for red flags: a bakery that orders lasers, refusal of installation and training, a forwarder as final address. If you know or are told of a military or weapons use, a licence is needed even for unlisted goods. This is the <b>catch-all</b>.' },
      { t: 'Look for an exception, or apply', d: 'Licence exceptions and general licences allow defined cases without an application, under conditions. Otherwise file an application with item, value, quantity, parties, end use and supporting papers, then wait.' },
      { t: 'Ship against the licence', d: 'Reserve quantity and value before goods issue. Print the required statement on the documents. File the customs export declaration with the licence number.' },
      { t: 'Close and keep records', d: 'Confirm delivery, report where the licence asks for it, and keep the file: five years is a common minimum in the US export rules and in the EU, longer for OFAC matters.' }
    ],
    widget: 'sanc-export-controls-intro',
    terms: [
      ['EAR', 'Export Administration Regulations. US rules for dual-use and less sensitive military items, run by the Bureau of Industry and Security (BIS), Department of Commerce.'],
      ['ITAR / USML', 'International Traffic in Arms Regulations and its United States Munitions List. Defence articles and services, run by the State Department (DDTC).'],
      ['ECCN', 'Export Control Classification Number: one digit, one letter, three digits, for example 2B001. The EU list uses the same pattern.'],
      ['EAR99', 'Subject to the EAR but not on its control list. Most consumer goods. Not the same as “no rules”.'],
      ['re-export', 'Shipping an item from one foreign country to another. In US law also a transfer to a new end user in the same country.'],
      ['deemed export', 'Releasing controlled technology or source code to a foreign national inside the country. It counts as an export to that person’s country.'],
      ['Entity List', 'BIS list of foreign parties that need a licence for items subject to the EAR, usually with little chance of approval.'],
      ['catch-all', 'Control of unlisted items because of their known or suspected end use.'],
      ['end-user statement (EUS / EUC)', 'A signed declaration by the buyer: who uses the item, where, what for, and that it will not be passed on without permission.'],
      ['foreign direct product rule', 'US rule that can cover a foreign-made product because it was made with specified US technology, software or equipment.'],
      ['draw-down', 'Deducting each shipment from the quantity and value that a licence allows.']
    ]
  },
  visual: {
    title: 'Does this transfer need a licence?',
    caption: 'Choose an item, a destination, an end user, an end use and a way of transfer. The path shows which question decides the case and which questions you must still answer. The country groups and results are a <b>simplified teaching model</b> of US-style rules. Real decisions need the current text and a specialist.'
  },
  gotchas: [
    { trap: '“It is EAR99, so we can ship it”', why: 'EAR99 only means that the item is not on the control list. Embargoed destinations, listed end users and prohibited end uses still require a licence. Many goods of highest concern for diversion to Russia, such as ordinary chips and bearings, are low-technology items.', fix: 'Never end the workflow after classification. Code the end-user and end-use checks <b>before</b> the “no licence required” exit.' },
    { trap: 'Confusing the tariff code with the control code', why: 'The HS code is for duty and statistics. The ECCN or EU Annex I code is for control. One HS code can cover controlled and uncontrolled machines, because the control depends on parameters such as accuracy or frequency.', fix: 'Keep both on the product, with separate owners and dates. Use HS codes to <b>flag</b>: the Common High Priority List, shared by the US, EU, UK and Japan, names 50 six-digit HS codes in four tiers for extra checks.' },
    { trap: 'Classifying once and for ever', why: 'Control lists change, often yearly. The EU updated its list in November 2025 and again in November 2026 (Delegated Regulation (EU) 2026/2288, adopted in September, in force since 20 November). A firmware option can also push the same model over a parameter limit.', fix: 'Store classification with list version, technical basis, author and date. When a list changes, find products by code family and re-classify. A new product variant needs its own decision.' },
    { trap: 'Thinking only of trucks and ships', why: 'Sending a drawing, giving a login to a server, screen sharing and a source-code review can all be exports of technology. Under the US rules, a release to a foreign national in your own office is a deemed export.', fix: 'Classify repositories and document spaces, not only products. Tie access to a technology code and to the person’s status. Encrypt end to end where the rules accept this as “no export”, and keep the keys out of reach.' },
    { trap: 'Assuming that the US looks at the same nationality everywhere', why: 'Under the EAR, the most recent citizenship or permanent residence counts as a general policy. Under the ITAR, all current citizenships count and past ones have counted too. Permanent residents of the US are US persons and are not covered by the deemed-export rule.', fix: 'Collect only what the applicable rule needs, with legal and HR, because nationality checks can also break anti-discrimination and privacy law. Let the access service read a decision (“cleared for 2E001: yes, until”) and not the passport data.' },
    { trap: 'Treating a licence as a yes/no flag', why: 'A licence covers named parties, a classification, a quantity, a value, a period and conditions. The eleventh unit, a new subsidiary as consignee or a day after expiry is an unlicensed export.', fix: 'Model a ledger: reserve, ship, release. Lock per licence so that two warehouses cannot use the last unit twice. Warn at 80% and 90 days before expiry.' },
    { trap: 'Hard-coding the state of the US 50% rule for listed entities', why: 'In September 2025 BIS extended Entity List and military end-user restrictions to companies owned 50% or more by listed parties. From 10 November 2025 the rule was <b>suspended</b> for a year, and in November 2026 the suspension was <b>extended to 10 January 2027</b>. So today an unlisted subsidiary is not caught by this rule alone, and it may be soon.', fix: 'Make the rule a dated switch, keep computing ownership in the background, and show it as a red flag meanwhile. Do not mix it up with the OFAC 50 Percent Rule, which has been in force all along. See <a href="sanc-entity-resolution.html">Entity resolution &amp; ownership graphs</a>.' },
    { trap: 'A signed end-user statement ends the discussion', why: 'It is a claim by an interested party. It does not protect you if the facts around it do not fit: capacity, address, website, order size, route.', fix: 'Compare the statement with independent data, record who checked it, and re-check for repeat orders. Unresolved red flags stop the order. “We did not ask” is not a defence, because knowledge includes awareness of a high probability.' }
  ],
  scenarios: [
    { title: 'Source code shared with a contractor', symptom: 'A team adds a contractor to a repository with controller software for a five-axis machine tool. A month later legal asks which countries the code was exported to.', cause: 'The repository contains controlled technology, but access was granted like any other. The contractor works from abroad and has a second colleague on the account.', fix: 'Remove access, preserve logs, and assess what was opened, by whom, from where. Then prevent: tag repositories with a technology code, make access requests run the licence decision, log reads, and give each person one account.' },
    { title: 'The last licence units are used twice', symptom: 'A licence covers 10 units. Two warehouses ship 6 and 5 on the same afternoon.', cause: 'Both read “6 used of 10 planned” from a nightly report. No reservation existed.', fix: 'Central ledger with a row lock per licence, a reservation at order release and an idempotency key per shipment. The unlicensed unit is a possible violation: preserve evidence and take legal advice about a voluntary disclosure.' },
    { title: 'A clean distributor, a strange order', symptom: 'A distributor founded eight months ago orders 3,000 navigation receivers. The delivery address is a forwarder in a free zone. All names pass screening.', cause: 'Diversion pattern. The items are on the high-priority list, the buyer has no history, and the final user is missing. Party screening alone cannot see it.', fix: 'Rule: high-priority HS code plus new customer plus forwarder address leads to a hold. Ask for the end customer and proof of business. If the answer does not convince, refuse, record it and tell the other sales entities, so that the order does not come back through another office.' },
    { title: 'A foreign-made product becomes subject to US rules', symptom: 'A European pump maker sells to a country under strict US controls. A US supplier changes its price list, and the share of controlled US parts rises from 9% to 11%.', cause: 'For that destination the de minimis level is 10%. The product did not change, but the calculation did. It was done once, at launch.', fix: 'Compute the share from the bill of materials with current prices and per destination. Recalculate on price and design changes. Remember that the foreign direct product rules are a separate test, without any percentage.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Controlled US content is compared with the 25% level or, for the most restricted destinations, 10%. “25% or less” is still de minimis. What is printed?', code: `import java.math.*;

public class Main {
    static String check(String item, String price, String usControlled, int limitPct) {
        BigDecimal pct = new BigDecimal(usControlled).multiply(BigDecimal.valueOf(100))
            .divide(new BigDecimal(price), 1, RoundingMode.HALF_UP);
        boolean subject = pct.compareTo(BigDecimal.valueOf(limitPct)) > 0;     // "25% or less" is de minimis
        return item + " " + pct + "% " + (subject ? "SUBJECT" : "de minimis");
    }
    public static void main(String[] a) {
        System.out.println(String.join(", ",
            check("pump/25", "80000", "17600", 25),       // same pump, two destinations
            check("pump/10", "80000", "17600", 10),
            check("drive/25", "40000", "10000", 25)));
    }
}`, options: ['pump/25 22.0% de minimis, pump/10 22.0% SUBJECT, drive/25 25.0% de minimis', 'pump/25 22.0% de minimis, pump/10 22.0% SUBJECT, drive/25 25.0% SUBJECT', 'pump/25 22.0% SUBJECT, pump/10 22.0% SUBJECT, drive/25 25.0% de minimis', 'pump/25 22.0% de minimis, pump/10 22.0% de minimis, drive/25 25.0% de minimis'], answer: 0, run: true, expect: 'pump/25 22.0% de minimis, pump/10 22.0% SUBJECT, drive/25 25.0% de minimis', explain: 'The same pump has two answers for two destinations, so the result belongs on the pair (product, destination) and not on the product. Exactly 25% is within the allowance. Only <b>controlled</b> US content for that destination counts, and some items have no allowance at all.' },
    { kind: 'predict', q: 'A licence covers 10 units and EUR 500,000 until 30 September 2026. Four shipments are checked in order. What is printed?', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

public class Main {
    record Shipment(String id, LocalDate date, int qty, String value) {}

    public static void main(String[] a) {
        int qtyLeft = 10;                                        // licence: 10 units, EUR 500,000, to 30 Sep 2026
        BigDecimal valueLeft = new BigDecimal("500000");
        LocalDate expiry = LocalDate.of(2026, 9, 30);
        List<Shipment> plan = List.of(
            new Shipment("S1", LocalDate.of(2026, 3, 10), 4, "180000"),
            new Shipment("S2", LocalDate.of(2026, 6, 2), 5, "330000"),
            new Shipment("S3", LocalDate.of(2026, 9, 30), 6, "250000"),
            new Shipment("S4", LocalDate.of(2026, 10, 1), 1, "10000"));
        for (Shipment s : plan) {
            BigDecimal v = new BigDecimal(s.value());
            String r = s.date().isAfter(expiry) ? "EXPIRED"
                     : s.qty() > qtyLeft ? "OVER_QTY"
                     : v.compareTo(valueLeft) > 0 ? "OVER_VALUE" : "OK";
            if (r.equals("OK")) { qtyLeft -= s.qty(); valueLeft = valueLeft.subtract(v); }
            System.out.print(s.id() + "=" + r + " ");
        }
        System.out.println("left=" + qtyLeft + "/" + valueLeft);
    }
}`, options: ['S1=OK S2=OK S3=OVER_QTY S4=EXPIRED left=1/-10000', 'S1=OK S2=OVER_VALUE S3=OK S4=EXPIRED left=0/70000', 'S1=OK S2=OVER_VALUE S3=OVER_QTY S4=OK left=5/310000', 'S1=OK S2=OVER_VALUE S3=EXPIRED S4=EXPIRED left=6/320000'], answer: 1, run: true, expect: 'S1=OK S2=OVER_VALUE S3=OK S4=EXPIRED left=0/70000', explain: 'After S1, 6 units and 320,000 remain. S2 has enough units but costs 330,000: refused on value, and it must not consume anything. S3 uses the last 6 units on the last valid day. S4 is one day late. Two limits and a date, all three checked every time.' },
    { kind: 'predict', q: 'A small ECCN reader gets a control code, a tariff code and EAR99. What is printed?', code: `import java.util.*;

public class Main {
    static final String[] CATEGORY = {"nuclear & misc", "materials", "materials processing", "electronics", "computers",
        "telecom & infosec", "sensors & lasers", "navigation & avionics", "marine", "aerospace & propulsion"};
    static final Map<Character, String> GROUP = Map.of('A', "equipment", 'B', "test/production equipment",
        'C', "materials", 'D', "software", 'E', "technology");

    static String read(String code) {
        if (code.equals("EAR99")) return "subject to EAR, unlisted";
        if (!code.matches("[0-9][A-E][0-9]{3}")) return "not an ECCN";
        return CATEGORY[code.charAt(0) - '0'] + "/" + GROUP.get(code.charAt(1));
    }
    public static void main(String[] a) {
        System.out.println(read("2E001") + " | " + read("8457.10") + " | " + read("EAR99"));
    }
}`, options: ['materials processing/technology | not an ECCN | subject to EAR, unlisted', 'electronics/technology | not an ECCN | not an ECCN', 'materials processing/technology | marine/materials | subject to EAR, unlisted', 'materials processing/equipment | not an ECCN | not an ECCN'], answer: 0, run: true, expect: 'materials processing/technology | not an ECCN | subject to EAR, unlisted', explain: '2E001 covers technology to develop items such as the machine tools of 2B001, so the drawing is controlled as well as the machine. 8457.10 is an HS heading for machining centres: a customs code in a different system.' },
    { kind: 'concept', q: 'All parties are clean, the item is unlisted, and the destination has no embargo. The buyer mentions by phone that the parts are for a missile project. What applies?', options: ['Nothing: the item is not listed', 'The catch-all: known weapons end use makes a licence necessary, and the call must be recorded', 'Only the buyer has a problem', 'It depends on the HS code'], answer: 1, explain: 'End-use controls cover unlisted items when the exporter knows, has been told by the authority, or has reason to suspect. In the EU this is article 4 of Regulation 2021/821. The knowledge of the sales person is the knowledge of the company.' },
    { kind: 'concept', q: 'An engineer in the US with foreign citizenship and no permanent residence reads controlled 2E001 drawings in the office. What is this under the EAR?', options: ['Nothing, because no border was crossed', 'A deemed export to the person’s most recent country of citizenship or permanent residence, which may need a licence', 'An import', 'Always forbidden'], answer: 1, explain: 'The release of technology counts as an export to that country. Whether a licence is needed depends on the technology and the country, as with a physical export. Merely using a machine is often not a release of its controlled technology.' },
    { kind: 'concept', q: 'What is the status of the US BIS “50% Affiliates Rule” at the end of December 2026?', options: ['In force since September 2025 without interruption', 'Repealed', 'Suspended, with the suspension extended to 10 January 2027', 'Never published'], answer: 2, explain: 'Published in September 2025, suspended from 10 November 2025, extended in November 2026. The OFAC 50 Percent Rule is a different rule by a different authority and is in force.' },
    { kind: 'concept', q: 'A US exporter receives a purchase order that says “goods must not contain materials from country X”, where X is the target of a foreign boycott that the US does not support. What must it consider?', options: ['Only the price', 'US anti-boycott rules: some such statements must not be agreed to, and receiving the request can itself be reportable', 'EU customs law', 'Nothing, because the buyer decides'], answer: 1, explain: 'Part 760 of the EAR. Reports are due by the last day of the month after the quarter in which the request arrived, for US persons in the US, and one month later for those outside. Purchase-order text screening can flag typical phrases.' }
  ],
  interview: [
    { q: 'How do export controls differ from sanctions?', a: '<p>Sanctions mainly prohibit dealing with <b>parties</b> and countries. Export controls mainly regulate <b>items</b>, wherever they are, and combine item, destination, user and use. A sanctions hit normally ends the deal. An export control result is often “yes, with a licence”. Technically the first is a matching problem and the second a rules problem with technical parameters, plus a ledger for licences. They overlap: listed end users, embargoed destinations, and the same order data.</p>', lvl: 'core' },
    { q: 'EAR versus ITAR?', a: '<p><b>ITAR</b> covers defence articles and services on the US Munitions List, run by the State Department. Almost every export needs authorisation, and manufacturers must register. <b>EAR</b> covers dual-use and some military items, run by BIS. Whether a licence is needed depends on item, country, user and use, and exceptions exist. First decide the jurisdiction, then the classification. A part made specially for a defence article can fall under ITAR, so ask before a “dual-use” product team reuses a military design.</p>', lvl: 'core' },
    { q: 'Read an ECCN for me.', a: '<p>Take <code>3A001</code>. The digit 3 is the category electronics. The letter A means equipment, assemblies and components (B is test, inspection and production equipment, C materials, D software, E technology). The last three digits number the entry, and their range hints at the source of the control: 0xx national security, 1xx missile technology, 2xx nuclear, 3xx chemical and biological, 6xx military items moved from the munitions list, 9xx mostly unilateral US controls. The sub-paragraphs hold the technical limits. The entry lists the reasons for control and the available exceptions.</p>', fu: 'Does the same code mean the same in the EU? Mostly for the codes that come from the shared international regimes. Check the text, because versions and national additions differ.', lvl: 'core' },
    { q: 'Walk me through a licence determination.', a: '<p>Is the transaction subject to the rules at all? Which jurisdiction and classification? What are the reasons for control, and does the country chart require a licence for this destination? Is any party listed? Is the end use prohibited? Any red flags? If a licence requirement exists, does an exception fit <b>all</b> facts? If not, apply. If no requirement remains, ship as “no licence required” and record why. I run the party and use checks for every item, and I store the version of each table used.</p>', lvl: 'core' },
    { q: 'What are de minimis and the foreign direct product rules?', a: '<p>Both explain why a product made outside the US can be subject to US rules. <b>De minimis</b> looks at content: controlled US parts, software or technology as a share of the value, with levels of 25% or 10% depending on the destination, and none for some items. The <b>foreign direct product rules</b> look at how it was made: with specified US technology, software or equipment, combined with a product scope and a destination or end-user scope. They are separate tests. Being under 25% does not protect you from the second.</p>', lvl: 'deep' },
    { q: 'What does the Entity List do, and what about subsidiaries?', a: '<p>Exports of items subject to the EAR to a listed party need a licence, as described in its entry, often for all items including EAR99. A listing also affects other roles, such as intermediate consignee. BIS adopted a rule in September 2025 that covers companies owned 50% or more by listed parties. It has been suspended since 10 November 2025, and the suspension now runs to 10 January 2027. Until then ownership by a listed party is a red flag that needs due diligence and not an automatic licence requirement under that rule. A company’s own listing always counts.</p>', lvl: 'deep' },
    { q: 'And military end use?', a: '<p>For certain countries, certain items need a licence if they go to a military end user or for a military end use, even though they would otherwise be free. The US keeps a list of military end users, which is expressly not complete, so the exporter has to check others. The EU has a similar catch-all for military end use in countries under an arms embargo, and the UK has its own version. For the system this means: end use is structured data with a source, not a comment field.</p>', lvl: 'deep' },
    { q: 'Give me the EU, UK and Indian systems in short.', a: '<ul><li><b>EU</b>: Regulation 2021/821. One common list (Annex I), catch-all in article 4, special attention to cyber-surveillance items, national lists that other members can use. Licences are issued by national authorities. EU general export authorisations cover common low-risk cases.</li><li><b>UK</b>: its own consolidated list and licensing by the Export Control Joint Unit, with open general licences for defined cases. Applications are moving from the older system SPIRE to LITE.</li><li><b>India</b>: SCOMET, administered mainly by the DGFT, with a revised list in force since October 2025 and a catch-all for unlisted items. Details in <a href="cmp-sanctions-trade.html">India &amp; peers compared</a>.</li></ul>', lvl: 'core' },
    { q: 'How do cloud and remote work change the picture?', a: '<p>Three separate cases. <b>Storage</b>: under the US rules, sending or storing unclassified controlled technology with end-to-end encryption that meets the stated conditions is not an export. An administrator who can read plain text breaks that. <b>Access</b>: giving a person abroad the ability to read it is an export. <b>Use of computing power</b>: BIS issued an interim final rule in November 2026 on remote access to advanced chips in data centres. It is new and open for comments, so I would check its current form before giving any answer to a cloud customer.</p>', lvl: 'deep' },
    { q: 'Design a licence management service.', a: '<p>Entities: licence with authority, items, parties, destinations, totals, validity, conditions. A ledger of reservations, shipments and releases. The order service asks for a determination and gets a decision id with a reason. If a licence is needed, the service finds a matching one and reserves quantity and value under a lock with an idempotency key. The warehouse can issue goods only with a reservation. Conditions such as “report after delivery” become tasks. Alerts on usage, expiry and changes to a named party. A daily job compares ledger, customs declarations and deliveries.</p>', fu: 'What if a shipment is cancelled? Write a compensating entry. Never delete the reservation.', lvl: 'deep' },
    { q: 'Can AI classify products?', a: '<p>It can propose. A model reads the datasheet, extracts the parameters that the control text asks about, and points to candidate codes with the matching sentence. A rule compares numbers with limits, and an engineer or classification officer signs. Measure how often the correct code is among the proposals, and count wrong “not listed” results separately, because those are the dangerous ones. Watch where the datasheet goes: sending controlled technology to an outside model can itself be an export.</p>', lvl: 'deep' },
    { q: 'Which neighbouring programmes share this data?', a: '<p><b>Anti-boycott</b>: US persons must not join certain foreign boycotts and may have to report requests. <b>Anti-bribery</b>: the US FCPA and the UK Bribery Act. Agents, customs brokers and officials who issue permits are typical risks in the export process. US enforcement of the FCPA was paused in early 2025 and continued under new guidelines from June 2025. <b>Customs</b>: value, origin and classification for duty. One third-party due diligence file should serve all of them, with separate decisions.</p>', lvl: 'core' },
    { q: 'What makes an export compliance programme credible?', a: '<p>Management commitment, a risk assessment, written classification and screening procedures, training for sales and engineering, record keeping, audits, and a way to stop an order that sales cannot override. As an engineer I add: the stop is technical, the reason is visible, the tables are versioned, and past decisions can be replayed.</p>', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through <b>web-search extracts only</b>. The documents could not be opened, so confirm the wording at the source.</p><ul><li>Affiliates Rule: <a href="https://www.federalregister.gov/documents/2025/11/12/2025-19846/one-year-suspension-of-expansion-of-end-user-controls-for-affiliates-of-certain-listed-entities" target="_blank" rel="noopener">Federal Register, 12 November 2025</a> (suspension); extension in <a href="https://public-inspection.federalregister.gov/2026-22793.pdf" target="_blank" rel="noopener">document 2026-22793</a>, with <a href="https://www.thompsonhinesmartrade.com/2026/11/bis-extends-affiliates-rule-until-january-2027/" target="_blank" rel="noopener">Thompson Hine</a> and <a href="https://globalsanctions.com/2026/11/us-bis-extends-suspension-50-rule-coming-into-force-until-10-january-2027/" target="_blank" rel="noopener">Global Sanctions</a></li><li>Scope of the EAR: <a href="https://www.law.cornell.edu/cfr/text/15/734.4" target="_blank" rel="noopener">15 CFR 734.4</a> (de minimis), <a href="https://www.law.cornell.edu/cfr/text/15/734.18" target="_blank" rel="noopener">734.18</a> (encryption), <a href="https://www.law.cornell.edu/cfr/text/15/744.21" target="_blank" rel="noopener">744.21</a> (military end use), <a href="https://www.law.cornell.edu/cfr/text/15/760.5" target="_blank" rel="noopener">760.5</a> (boycott reports), <a href="https://www.law.cornell.edu/cfr/text/15/732.3" target="_blank" rel="noopener">732.3</a> (steps)</li><li><a href="https://www.bis.gov/licensing/country-guidance/common-high-priority-items-list-chpl" target="_blank" rel="noopener">BIS: Common High Priority List</a> and <a href="https://www.bis.gov/media/documents/deemed-exports-faqs.pdf" target="_blank" rel="noopener">deemed export FAQs</a></li><li><a href="https://bis.gov/press-release/bis-issues-rule-addressing-remote-access-american-super-intelligence-technology" target="_blank" rel="noopener">BIS on the remote access rule</a> (November 2026)</li><li>EU: <a href="https://policy.trade.ec.europa.eu/help-exporters-and-importers/exporting-dual-use-items_en" target="_blank" rel="noopener">Commission page on dual-use items</a>, <a href="https://policy.trade.ec.europa.eu/news/2025-update-eu-control-list-dual-use-items-2025-09-08_en" target="_blank" rel="noopener">2025 list update</a>, <a href="https://kpmg.com/us/en/taxnewsflash/news/2026/09/eu-updates-dual-use-export-control-list.html" target="_blank" rel="noopener">KPMG on the 2026 update</a></li><li>UK: <a href="https://www.gov.uk/government/publications/licensing-statistics-statement-of-administrative-sources" target="_blank" rel="noopener">licensing statistics notes on SPIRE and LITE</a>. India: <a href="https://www.dgft.gov.in/CP/?opt=scomet" target="_blank" rel="noopener">DGFT SCOMET page</a></li><li>FCPA: <a href="https://corpgov.law.harvard.edu/2025/06/25/doj-resumes-fcpa-enforcement-with-new-guidelines/" target="_blank" rel="noopener">Harvard Law School Forum</a> (June 2025)</li></ul><p>The meaning of ECCN digits and the record-keeping periods are general knowledge and were not looked up.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Licence determination as an ordered rule chain (Java 21)', lang: 'java', code: `import java.util.*;

enum Authority { ITAR, EAR, EU_DUAL_USE }
record Item(String sku, String code, Authority authority) {}          // code: "2B001", "EAR99", ...
record Release(Item item, String destination, String endUser, String endUse, boolean militaryEndUseKnown,
               boolean redFlagOpen) {}

sealed interface Outcome permits NoLicenceNeeded, LicenceNeeded, Stop {}
record NoLicenceNeeded(String basis) implements Outcome {}            // basis is printed on export papers
record LicenceNeeded(String reason, boolean presumptionOfDenial) implements Outcome {}
record Stop(String reason) implements Outcome {}

/** Reference data owned by compliance, versioned and effective-dated. Nothing here is a constant in code. */
interface ControlData {
    boolean embargoed(String country);
    boolean listedEndUser(String party);                              // Entity List and similar
    boolean militaryRuleApplies(String country, String code);
    boolean controlledTo(String code, String country);                // control reasons x country chart
    Optional<String> exceptionFor(Release r);                         // licence exception whose terms are all met
}

final class LicenceDetermination {
    /** End-user and end-use checks come BEFORE the easy exit: they apply to EAR99 items too. */
    static Outcome decide(Release r, ControlData c) {
        if (r.redFlagOpen()) return new Stop("unresolved red flag: ask, document, then decide");
        if (r.item().authority() == Authority.ITAR) return new LicenceNeeded("defence article: ITAR authorisation", false);
        if (c.embargoed(r.destination())) return new LicenceNeeded("embargoed destination", true);
        if (c.listedEndUser(r.endUser())) return new LicenceNeeded("listed end user", true);
        if (r.militaryEndUseKnown() && c.militaryRuleApplies(r.destination(), r.item().code()))
            return new LicenceNeeded("military end use or end user", true);
        if (!c.controlledTo(r.item().code(), r.destination())) return new NoLicenceNeeded("NLR");
        return c.exceptionFor(r).<Outcome>map(NoLicenceNeeded::new)
                .orElseGet(() -> new LicenceNeeded("item controlled to this country", false));
    }
}`, note: 'The order is the point: the exit “no licence required” comes last. Every table behind <code>ControlData</code> is dated, so the suspended Affiliates Rule is one more row that can change on a known day.' },
    { title: 'Licence ledger with a safe draw-down (Postgres)', lang: 'sql', code: `CREATE TABLE export_licence (
  licence_no  text PRIMARY KEY,
  authority   text NOT NULL,                  -- BIS, DDTC, BAFA, ECJU, DGFT ...
  item_code   text NOT NULL,                  -- the classification the licence was granted for
  end_user_id bigint NOT NULL,
  destination char(2) NOT NULL,
  qty_total   int NOT NULL,
  value_total numeric(18,2) NOT NULL,
  valid_from  date NOT NULL,
  valid_to    date NOT NULL,
  conditions  jsonb NOT NULL DEFAULT '[]'
);
-- Append-only ledger: reservations are negative, releases of unused reservations positive.
CREATE TABLE licence_ledger (
  entry_id    uuid PRIMARY KEY,               -- idempotency key from the shipping system
  licence_no  text NOT NULL REFERENCES export_licence,
  shipment_id text NOT NULL,
  qty         int NOT NULL,
  value       numeric(18,2) NOT NULL,
  at          timestamptz NOT NULL DEFAULT now()
);

-- Reserve 4 units worth 180,000 for one shipment. Run both statements in one transaction.
BEGIN;
SELECT 1 FROM export_licence WHERE licence_no = 'LIC-7' FOR UPDATE;   -- serialise draw-downs per licence
INSERT INTO licence_ledger (entry_id, licence_no, shipment_id, qty, value)
SELECT '6f1c1f0e-0d5b-4a51-9d7e-2f4b1f0a7a01', l.licence_no, 'SHP-1', -4, -180000
FROM export_licence l
LEFT JOIN LATERAL (SELECT coalesce(sum(qty), 0) AS q, coalesce(sum(value), 0) AS v
                   FROM licence_ledger x WHERE x.licence_no = l.licence_no) used ON true
WHERE l.licence_no = 'LIC-7'
  AND l.end_user_id = 501 AND l.destination = 'AE' AND l.item_code = '2B001'   -- same facts as licensed
  AND DATE '2026-03-10' BETWEEN l.valid_from AND l.valid_to
  AND l.qty_total + used.q >= 4 AND l.value_total + used.v >= 180000
ON CONFLICT (entry_id) DO NOTHING;            -- 0 rows inserted and no such entry_id: not covered, hold
COMMIT;`, note: 'Tested on Postgres 16: running the reservation twice with the same <code>entry_id</code> inserts one row. The row lock on the licence serialises two warehouses that want the last unit.' },
    { title: 'Technology access as an export decision (Java 21)', lang: 'java', code: `import java.time.*;
import java.util.*;

/** Computed by export control from the person's status and the rules. Holds no passport data. */
record Clearance(String userId, String techCode, Set<String> fromCountries, LocalDate validTo, String basis) {}
record AccessRequest(String userId, String repository, String techCode, String connectionCountry, LocalDate on) {}
record AccessDecision(boolean allowed, String reason) {}

final class TechnologyAccess {
    private final Map<String, List<Clearance>> byUser;
    TechnologyAccess(Map<String, List<Clearance>> byUser) { this.byUser = Map.copyOf(byUser); }

    AccessDecision decide(AccessRequest r) {
        if (r.techCode() == null)                                  // unknown is not harmless
            return new AccessDecision(false, "repository is not classified yet");
        if (r.techCode().equals("UNCONTROLLED"))
            return new AccessDecision(true, "no controlled technology");
        return byUser.getOrDefault(r.userId(), List.of()).stream()
            .filter(c -> c.techCode().equals(r.techCode()))
            .filter(c -> !r.on().isAfter(c.validTo()))
            .filter(c -> c.fromCountries().contains(r.connectionCountry()))   // opening it while travelling is an export too
            .findFirst()
            .map(c -> new AccessDecision(true, c.basis()))
            .orElse(new AccessDecision(false, "no clearance for " + r.techCode() + " from " + r.connectionCountry()));
    }
}`, note: 'The access service sees a yes or no with an end date. It never receives nationality data. The clearance is computed by the export control team’s service.' }
  ]
});
