IA.register({
  track: 'domain',
  slug: 'sanc-shipping-trade',
  title: 'Shipping & trade compliance',
  tagline: 'A container carrier moves boxes it cannot look inside, for parties it knows mostly as names on a form, through ports in many jurisdictions. Trade compliance means checking <b>who</b> (parties), <b>where</b> (ports and countries), <b>on what</b> (the vessel) and <b>what</b> (the cargo) at each step from booking to release.',
  tldr: {
    problem: 'Sanctions and export controls bite on physical trade. A carrier that loads a controlled machine tool for a front company, or delivers to a port in an embargoed region through a transshipment hub, has provided a prohibited service, even though the paperwork said “spare parts” and the consignee was “to order”.',
    model: 'Follow the shipment: <b>booking → shipping instructions → gate-in → loading → bill of lading → transshipment → discharge → release</b>. At each stage new data appears (parties, final route, vessel, cargo detail) and each new or changed fact is screened: <b>parties</b> against denied-party lists, <b>places</b> against embargo data, <b>vessels</b> by IMO number, <b>goods</b> by HS code and description against dual-use and restricted-goods rules. The earlier a problem is found, the cheaper it is.',
    hook: 'Before loading you can say no. After loading you own a problem at sea. Screen at booking, re-screen on every change, and screen again before release.',
    facts: [
      { v: '6 digits', l: 'of an HS code are harmonised worldwide (chapter 2, heading 4, subheading 6); countries add their own digits: EU CN 8, TARIC 10, US HTS 10' },
      { v: '7 digits', l: 'IMO ship number: stays with the hull for life while name, flag and owner change; the last digit is a check digit' },
      { v: '24 hours', l: 'before loading at the foreign port: deadline for the cargo declaration to US Customs for containerised cargo bound for the US (the 24-hour rule)' }
    ]
  },
  intro: {
    what: 'In container shipping a customer books space on a ship to move a box from A to B. The carrier issues a <b>bill of lading</b>, carries the box, often moving it between ships at a hub port, and hands it over at destination. Trade compliance is the set of checks that make sure the carrier does not carry for sanctioned parties, to prohibited places, on problem vessels, or carry goods that need a licence. It combines sanctions (see <a href="sanc-basics.html">Sanctions basics</a>) with export controls and customs rules.',
    analogy: { icon: '📦', title: 'A parcel service that cannot open parcels', text: 'A courier accepts a sealed parcel with a form: sender, receiver, contents “gift”. The courier is still responsible if the receiver is banned or the “gift” is a controlled part. So the courier checks the names, the address, the declared contents and whether the story makes sense, and checks again when the sender changes the address mid-route.' },
    steps: [
      { t: 'Booking', d: 'The customer (shipper or a freight forwarder) asks for space: origin, destination, container type, commodity. Often only the booking party and a rough commodity are known. First screening.' },
      { t: 'Shipping instructions', d: 'The shipper sends the details for the bill of lading: shipper, consignee, notify party, exact cargo description, HS code, weights. Most party and cargo data arrives <b>here</b>, days after booking. Full screening.' },
      { t: 'Gate-in and loading', d: 'The container arrives at the terminal and is loaded on a named vessel and voyage. The vessel and the actual routing are now fixed. Advance customs filings go out before loading.' },
      { t: 'Bill of lading issued', d: 'The carrier issues the bill of lading (B/L): a <b>receipt</b> for the goods, <b>evidence of the contract</b> of carriage, and, if negotiable, a <b>document of title</b> that can be sold on while the cargo is at sea.' },
      { t: 'Transshipment', d: 'At a hub port the box moves to another vessel. The second vessel and the hub country bring new facts to screen. Amendments to consignee or destination often arrive in this phase.' },
      { t: 'Discharge and release', d: 'At the port of discharge the cargo is released to whoever is entitled: the named consignee, or the holder of the original negotiable B/L. Last screening before the cargo leaves the carrier’s control.' }
    ],
    widget: 'sanc-shipping-trade-intro',
    terms: [
      ['shipper / consignee / notify party', 'Shipper: the party sending the goods (usually the exporter). Consignee: the party entitled to receive them. Notify party: who the carrier informs on arrival; often the real buyer or its agent.'],
      ['freight forwarder / NVOCC', 'An intermediary that arranges transport. An NVOCC (non-vessel-operating common carrier) issues its own “house” bill of lading to the real shipper and appears as shipper on the carrier’s “master” bill.'],
      ['bill of lading (B/L)', 'Receipt, evidence of contract and document of title. “To order” B/Ls are negotiable; a straight B/L or sea waybill names a fixed consignee.'],
      ['manifest', 'The list of all cargo on a vessel, filed with customs.'],
      ['Incoterms', 'ICC rules (current edition 2020, 11 terms such as EXW, FOB, CIF, DAP, DDP) that say which of seller and buyer arranges transport, pays which cost, and where risk passes.'],
      ['HS code', 'Harmonized System code: the worldwide classification of goods used for tariffs and controls.'],
      ['dual-use goods', 'Goods, software and technology with both civil and military uses. Exporting them needs a licence to many destinations.'],
      ['transshipment', 'Moving a container from one vessel to another at an intermediate port.']
    ]
  },
  visual: {
    title: 'One voyage, four kinds of check',
    caption: 'Choose the consignee, route, cargo and vessel, then step the shipment along the route. At each stage the checks that can run with the data known at that point are listed with their result. Watch <b>where</b> a problem is first detectable and what it costs to find it late.'
  },
  gotchas: [
    { trap: 'Screening only the booking party', why: 'The booking is often made by a freight forwarder. The real shipper, consignee and notify party arrive later with the shipping instructions, and behind a forwarder’s master bill sit house bills with the real parties, which the carrier may never see.', fix: 'Screen every party field at every data event: booking, shipping instructions, each amendment, B/L issue, release. For forwarder cargo, rely on contractual compliance clauses and screen house-bill parties where customs filings (such as ICS2 or US filings) make them visible.' },
    { trap: 'Consignee “TO ORDER”', why: 'A negotiable bill “to order” or “to order of [bank]” names no final receiver. The cargo goes to whoever presents the original bill at destination. The real buyer may be unknown until release, and the bill can change hands at sea.', fix: 'Treat “to order” as a risk factor, screen the notify party and the bank, and screen the party that actually presents the bill <b>before release</b>. Release is a screening event, not only a logistics step.' },
    { trap: 'Trusting the vessel name', why: 'A ship can be renamed and reflagged in days. “Flag hopping” and renaming are used to shake off a listing. The <b>IMO number</b> stays with the hull from build to scrap. Lists identify vessels by IMO number for this reason.', fix: 'Key vessels on IMO number, validate its check digit on input, and screen the number plus the registered owner, operator, manager and flag. Use the name only as a display field.' },
    { trap: 'Checking only origin and destination', why: 'Evasion uses third countries: cargo is booked to a hub near the restricted destination and re-exported, or the destination is amended after loading. The carrier’s own transshipment ports and the vessels on each leg also create jurisdiction (an EU port call, a US-flagged feeder).', fix: 'Screen the whole route: place of receipt, port of load, every transshipment port, port of discharge, place of delivery, and each leg’s vessel. Re-screen on every routing or destination change, and flag known diversion patterns (controlled goods to a small neighbouring hub with no matching industry).' },
    { trap: 'Relying on the HS code alone for dual-use', why: 'The HS code is a customs classification; the export control classification (EU Annex I entry, US ECCN) is a different system. One HS subheading can contain both harmless and controlled items, and shippers mis-declare. Descriptions such as “spare parts”, “equipment”, “samples” say nothing.', fix: 'Use HS codes as an <b>indicator</b>: map high-risk HS codes (for example the published common high-priority item lists) to a manual review, combine with destination and party risk, reject vague descriptions at shipping-instruction time, and ask the shipper for the classification and licence. The licence decision itself is in <a href="sanc-export-controls.html">Export controls &amp; licensing</a>.' },
    { trap: 'Mixing up dangerous goods with sanctions screening', why: 'Dangerous goods (IMDG Code: classes 1 to 9, UN numbers) are a <b>safety</b> control about stowage and fire risk. They are declared and handled by operations. A cargo can be perfectly legal under sanctions and deadly if mis-declared, and the other way round.', fix: 'Keep them as separate controls with separate owners, but share the cargo-description text analysis: the same vague or false description hides both problems.' },
    { trap: 'Assuming the hit comes before the cargo moves', why: 'Designations happen while cargo is on the water, and amendments arrive after loading. Once loaded, the options are bad: discharging at the next port needs a place willing to take it; returning it to a listed shipper may itself be prohibited; delivering it is prohibited.', fix: 'Have a playbook per situation (before gate-in, in terminal, on board, at transshipment, at destination) agreed with legal. The system needs a hold that operations systems respect at each of those points, and a way to apply for a licence and record it.' }
  ],
  scenarios: [
    { title: 'Destination changed after loading', symptom: 'A container of machine parts is booked from Northern Europe to a Mediterranean hub. Ten days into the voyage the forwarder files a “change of destination” to a port in a country bordering a sanctioned one, with a new consignee incorporated three months ago.', cause: 'A classic diversion typology: clean booking first, real destination later. The amendment went through the operations system, which did not call screening for amendments.', fix: 'Every amendment to parties, route or cargo is a screening event with its own request id. Add typology rules: change of destination after loading + newly formed consignee + high-risk HS code → mandatory compliance review, container held at the transshipment port until cleared.' },
    { title: 'Vessel on the route becomes listed mid-schedule', symptom: 'A partner’s feeder vessel that carries the carrier’s containers on a short second leg is designated by one regime on Tuesday. Forty of the carrier’s containers are planned on its next sailing.', cause: 'Vessel screening ran when the schedule was created, by vessel name. The listing was by IMO number, under a new name, and no re-screen ran when the list changed.', fix: 'Store the IMO number for every leg, including partner and feeder vessels. On each list delta, re-screen all vessels in active schedules and all containers planned on them. Re-plan the forty containers to another sailing; do not load.' },
    { title: '“Spare parts” that were machine tools', symptom: 'Customs at a transshipment port opens a container declared as “used spare parts, HS 8487” and finds numerically controlled machine tools. The carrier is asked what checks it did.', cause: 'Mis-declaration by the shipper. The carrier cannot inspect sealed containers (bills say “shipper’s load and count” and “said to contain”), but the booking showed red flags that nobody combined: vague description, weight far above what the description suggests, a first-time shipper, a destination with known diversion risk.', fix: 'Reject vague descriptions at shipping-instruction time with a controlled vocabulary check. Score red-flag combinations instead of single fields: description quality, weight versus commodity plausibility, customer age, route risk. Keep the evidence of the checks: the defence is a documented, risk-based control, not perfection.' },
    { title: 'Advance filing rejected, container left on the quay', symptom: 'Containers for an EU port miss their vessel. Customs returned a “do not load” message a few hours before cut-off.', cause: 'Under advance cargo information regimes (EU ICS2 entry summary declaration, US 24-hour rule) customs risk-assess the data before loading. The filing had a six-digit HS code missing and a consignee without a proper address, so it was incomplete.', fix: 'Validate data quality at shipping-instruction time against the filing rules: six-digit HS code, full party names and addresses, acceptable goods description. Compliance screening and customs filing use the same fields, so one data-quality gate serves both.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'IMO ship numbers carry a check digit. What does this validator print for the four inputs?', code: `public class Main {
    // IMO ship number: 7 digits. Multiply the first six by 7,6,5,4,3,2; the sum's last digit must equal digit 7.
    static boolean validImo(String imo) {
        if (!imo.matches("\\\\d{7}")) return false;
        int sum = 0;
        for (int i = 0; i < 6; i++) sum += (imo.charAt(i) - '0') * (7 - i);
        return sum % 10 == imo.charAt(6) - '0';
    }

    public static void main(String[] a) {
        String[] in = { "9074729", "9074792", "1234567", "907472" };
        StringBuilder sb = new StringBuilder();
        for (String s : in) sb.append(validImo(s) ? "ok " : "bad ");
        System.out.println(sb.toString().trim());
    }
}`, options: ['ok bad bad bad', 'ok bad ok bad', 'ok ok bad bad', 'bad bad ok bad'], answer: 1, run: true, expect: 'ok bad ok bad', explain: '9074729: 9×7 + 0×6 + 7×5 + 4×4 + 7×3 + 2×2 = 63 + 0 + 35 + 16 + 21 + 4 = 139, last digit 9, matches. 9074792 has the last two digits swapped: 63 + 0 + 35 + 16 + 9×3 + 7×2 = 155, last digit 5, but the number ends in 2, so the typo is caught. 1234567 gives 7+12+15+16+15+12 = 77, last digit 7: valid by arithmetic, which shows that a check digit proves the number is well-formed, not that the ship exists. The fourth has only six digits.' },
    { kind: 'predict', q: 'Container numbers follow ISO 6346 with a check digit. What is printed?', code: `public class Main {
    // ISO 6346 container number: 4 letters + 6 digits + 1 check digit.
    // Letters count up from A=10 but skip multiples of 11 (so B=12, L=23, V=34).
    static int value(char c) {
        if (Character.isDigit(c)) return c - '0';
        int v = 10;
        for (char x = 'A'; x < c; x++) { v++; if (v % 11 == 0) v++; }
        return v;
    }

    static int checkDigit(String first10) {
        long sum = 0;
        for (int i = 0; i < 10; i++) sum += (long) value(first10.charAt(i)) << i;   // weight 2^i
        return (int) (sum % 11 % 10);
    }

    public static void main(String[] a) {
        String typed = "CSQU3054383";
        String swapped = "CSQU3045383";          // two digits transposed by a typist
        System.out.println(value('C') + " " + value('U'));
        System.out.println(checkDigit(typed.substring(0, 10)) + " " + checkDigit(swapped.substring(0, 10)));
    }
}`, options: ['13 32\n3 1', '12 30\n3 3', '13 32\n3 3', '12 31\n3 1'], answer: 0, run: true, expect: '13 32\n3 1', explain: 'Letter values start at A=10 and skip multiples of 11, so B=12, C=13 and U=32. Each of the first ten characters is weighted by 2 to the power of its position, the sum is taken modulo 11, and 10 maps to 0. CSQU305438 gives check digit 3, so CSQU3054383 is well-formed. Swapping two digits changes the check digit to 1, so the typed number with final 3 is rejected at input instead of creating an unmatchable record.' },
    { kind: 'concept', q: 'Which three functions does a negotiable bill of lading have?', options: ['Invoice, packing list, certificate of origin', 'Receipt for the goods, evidence of the contract of carriage, document of title', 'Customs declaration, insurance policy, receipt', 'Booking confirmation, manifest, delivery order'], answer: 1, explain: 'As a document of title it lets the holder claim the goods and lets the goods be sold or pledged to a bank while at sea. A sea waybill is only receipt and contract evidence and names a fixed consignee.' },
    { kind: 'concept', q: 'A vessel was renamed twice and changed flag in the last year. Which identifier lets you tie its history together?', options: ['The call sign', 'The MMSI', 'The IMO number', 'The vessel name plus flag'], answer: 2, explain: 'The IMO number is assigned to the hull and never changes. The MMSI (the radio identity used by AIS) and the call sign usually change with the flag. Frequent renaming and reflagging is itself a red flag.' },
    { kind: 'concept', q: 'An HS code is 8457.10. What do the parts mean?', options: ['84 = country, 57 = port, 10 = year', 'Chapter 84 (machinery), heading 8457, subheading 8457.10: six digits that mean the same in every country', 'It is a US-only code', 'It is an export control classification number'], answer: 1, explain: 'Chapter (2 digits), heading (4), subheading (6) are set by the World Customs Organization. Digits beyond six are national. An ECCN such as 2B001 is a separate, export-control classification.' },
    { kind: 'concept', q: 'A tanker’s AIS signal disappears for four days near a sanctioned country’s waters and reappears with a deeper draught. What does this suggest?', options: ['Normal maintenance', 'A possible “dark” port call or ship-to-ship transfer to load cargo of concealed origin', 'A customs inspection', 'A change of flag'], answer: 1, explain: 'AIS (Automatic Identification System) gaps, spoofed positions and draught changes without a declared port call are standard deceptive-shipping indicators published by authorities. For container carriers the indicator matters mainly when chartering vessels or using partner feeders.' },
    { kind: 'concept', q: 'At which point is a sanctions hit cheapest to handle?', options: ['At release to the consignee', 'At transshipment', 'At booking, before a container is released to the shipper', 'After discharge'], answer: 2, explain: 'At booking the carrier simply declines. Later the carrier holds physical cargo: storage and <a href="log-pricing-demurrage.html">demurrage</a> accrue, the box blocks equipment, and returning or delivering the cargo may need a licence.' }
  ],
  interview: [
    { q: 'Walk me through a container shipment end to end.', a: '<p>A shipper or forwarder requests a quote and makes a <b>booking</b>. The carrier confirms space and releases an empty container. The shipper stuffs it and delivers it to the terminal before cut-off (<b>gate-in</b>), and sends <b>shipping instructions</b> with the bill-of-lading details. The carrier files advance customs data, the terminal <b>loads</b> the box, and the carrier issues the <b>bill of lading</b>. The box may be <b>transshipped</b> at a hub. At destination it is <b>discharged</b>, customs-cleared by the importer, and <b>released</b> against the original bill or a telex release, then picked up and the empty returned. The operational side (events, documents, tracking) is in <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>.</p>', lvl: 'core' },
    { q: 'Who are the parties on a bill of lading and why does each matter for compliance?', a: '<ul><li><b>Shipper</b>: the exporter or its forwarder. Could be a listed seller or a front.</li><li><b>Consignee</b>: entitled to the goods. Could be listed, or “to order”, which hides the buyer.</li><li><b>Notify party</b>: often the real buyer or its agent. Frequently where the true end user shows up.</li><li><b>Forwarder / NVOCC</b>: stands between carrier and real parties; hides them behind house bills.</li><li><b>Carrier</b> and vessel operator: the regulated service provider.</li></ul><p>All are screened, on every change.</p>', lvl: 'core' },
    { q: 'What are the three functions of a bill of lading, and why does “document of title” complicate screening?', a: '<p>Receipt, evidence of the contract of carriage, document of title. Because a negotiable bill can be endorsed to a new holder, the party entitled to the cargo can change after loading without the carrier being told. The carrier learns who it is delivering to at <b>release</b>. So party screening cannot be finished at booking; release needs its own check.</p>', lvl: 'core' },
    { q: 'What do you screen besides names?', a: '<p><b>Places</b>: countries and specific ports and regions in the route, against embargo data. <b>Vessels</b>: IMO number against lists; owner, operator, flag; behaviour indicators for chartered tonnage. <b>Goods</b>: HS code and free-text description against restricted-goods lists (sanctions import/export bans, dual-use indicators), plus plausibility. <b>Combinations</b>: a harmless product is a concern on a diversion route to a newly formed consignee.</p>', lvl: 'core' },
    { q: 'Explain HS codes, and how they relate to export control classifications.', a: '<p>The Harmonized System from the World Customs Organization classifies all goods: 2-digit chapter, 4-digit heading, 6-digit subheading, common to all members. Countries extend it (EU Combined Nomenclature 8 digits, TARIC 10; US HTS 10). Export controls use other lists: the EU dual-use list in Annex I of Regulation (EU) 2021/821, the US Commerce Control List with ECCNs under the Export Administration Regulations; items not listed are EAR99. There are correlation tables between HS and control entries, but they are many-to-many, so HS is a risk indicator and not a determination.</p>', fu: 'Who is legally responsible for the classification: the exporter or the carrier?', lvl: 'core' },
    { q: 'What are dual-use goods and what is the BIS Entity List?', a: '<p>Dual-use items have civil and military uses: machine tools, certain electronics, sensors, chemicals, encryption. Exporting them may need a licence depending on item, destination, end user and end use. The Entity List is published by the US Bureau of Industry and Security: named foreign parties to which exports of items subject to the EAR need a licence, usually with a presumption of denial. It is not an asset-freeze list; it is an export restriction. A carrier screens it because transporting an item in violation of the EAR is itself prohibited.</p>', lvl: 'deep' },
    { q: 'Name evasion typologies in shipping and how a system detects them.', a: '<ul><li><b>Transshipment through third countries</b>: route and party rules, post-loading destination changes.</li><li><b>Vague or false cargo descriptions</b>: controlled vocabulary, weight/value plausibility.</li><li><b>“To order” and shell consignees</b>: company age, shared addresses, screening at release.</li><li><b>Vessel identity games</b>: flag hopping, renaming, AIS gaps and spoofing, ship-to-ship transfers: key on IMO number, use vessel-behaviour data.</li><li><b>Mismatch of goods and route</b>: goods that the destination has no industry for.</li><li><b>Falsified documents</b>: certificates of origin that hide the true origin.</li></ul><p>Single indicators are weak; rules score combinations.</p>', lvl: 'deep' },
    { q: 'What happens operationally on a hit?', a: '<p>Depends on the stage. <b>Booking</b>: the booking is held, not confirmed; no empty container is released. <b>In terminal before loading</b>: a load stop is sent to the terminal; the box stays on the quay. <b>On board</b>: nothing can be done until the next port; plan to hold it there. <b>Transshipment port</b>: do not load the next leg. <b>Destination</b>: do not release. In parallel the alert is investigated; if it is a true match, legal decides between rejection, return, blocking and reporting, or a licence application. Each hold must be visible in the operational system, and each release must come only from the compliance decision.</p>', fu: 'How do you make sure the hold cannot be bypassed by a user in the operations system?', lvl: 'core' },
    { q: 'How would you model a shipment for screening?', a: '<p>A <b>shipment</b> with versioned snapshots. Each snapshot has parties with roles, a route as ordered legs (port, vessel IMO, voyage), cargo lines (description, HS code, weight, dangerous-goods data) and documents. Each change creates a new snapshot and a screening request for the changed parts. Screening results reference the snapshot version. Holds are a separate entity with reason, scope (booking, container, bill) and state, so that several independent holds (compliance, customs, finance) can coexist and release independently.</p>', lvl: 'deep' },
    { q: 'What are advance cargo filings and how do they relate to compliance screening?', a: '<p>Customs authorities require cargo data before loading or arrival to do their own risk assessment: the US 24-hour rule (manifest data 24 hours before loading abroad) with the importer security filing known as “10+2”, and the EU Import Control System 2 with its entry summary declaration, rolled out to maritime carriers and forwarders in phases from 2024. They can answer with a “do not load”. For the carrier this is a second, external screening using the same data, so data quality (six-digit HS code, real party names and addresses) is a shared prerequisite.</p>', lvl: 'deep' },
    { q: 'What do Incoterms have to do with compliance?', a: '<p>They define who arranges and pays for carriage and where risk passes. That tells you who the carrier’s contractual customer is. Under EXW or FOB the <b>buyer</b> usually arranges the main carriage, so the booking party is the foreign buyer or its forwarder; under CIF or DAP it is the seller. They do not define who the exporter of record is or who needs the export licence, but they explain why the booking party may be someone other than the shipper.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Shipment snapshot and screening scope (Java 21)', lang: 'java', code: `import java.util.*;

public record Party(Role role, String name, String countryCode, String address) {
    public enum Role { BOOKING_PARTY, SHIPPER, CONSIGNEE, NOTIFY, FORWARDER }
}
public record Leg(int seq, String loadPort, String dischargePort, String vesselImo, String voyage) {}
public record CargoLine(String description, String hsCode, java.math.BigDecimal grossWeightKg) {}

public record ShipmentSnapshot(String shipmentId, int version, Stage stage,
                               List<Party> parties, List<Leg> legs, List<CargoLine> cargo) {
    public enum Stage { BOOKED, INSTRUCTED, GATED_IN, LOADED, BL_ISSUED, IN_TRANSSHIPMENT, DISCHARGED, RELEASED }
}

/** What must be re-screened when a new snapshot arrives? Only what changed, plus everything before release. */
public sealed interface ScreeningTask permits PartyTask, PlaceTask, VesselTask, GoodsTask {}
record PartyTask(Party party) implements ScreeningTask {}
record PlaceTask(String unlocode) implements ScreeningTask {}
record VesselTask(String imo) implements ScreeningTask {}
record GoodsTask(CargoLine line, String destinationCountry) implements ScreeningTask {}

final class ScreeningPlanner {
    static List<ScreeningTask> plan(ShipmentSnapshot before, ShipmentSnapshot now) {
        boolean full = before == null || now.stage() == ShipmentSnapshot.Stage.DISCHARGED;  // full check before release
        List<ScreeningTask> tasks = new ArrayList<>();
        for (Party p : now.parties())
            if (full || !before.parties().contains(p)) tasks.add(new PartyTask(p));
        for (Leg l : now.legs())
            if (full || !before.legs().contains(l)) {
                tasks.add(new PlaceTask(l.loadPort()));
                tasks.add(new PlaceTask(l.dischargePort()));
                tasks.add(new VesselTask(l.vesselImo()));
            }
        String dest = now.legs().isEmpty() ? null : now.legs().getLast().dischargePort().substring(0, 2);
        boolean destChanged = full || !Objects.equals(dest,
            before.legs().isEmpty() ? null : before.legs().getLast().dischargePort().substring(0, 2));
        for (CargoLine c : now.cargo())
            if (destChanged || !before.cargo().contains(c)) tasks.add(new GoodsTask(c, dest));
        return tasks;
    }
}`, note: 'Ports use UN/LOCODE (two-letter country code + three-character place, for example NLRTM), so the country is the first two characters. A destination change re-screens the goods even if the cargo lines did not change.' },
    { title: 'Route and goods rules as data (Postgres)', lang: 'sql', code: `CREATE TABLE shipment_leg (
  shipment_id   text NOT NULL,
  version       int  NOT NULL,
  seq           int  NOT NULL,
  load_port     char(5) NOT NULL,          -- UN/LOCODE
  discharge_port char(5) NOT NULL,
  vessel_imo    char(7) NOT NULL CHECK (vessel_imo ~ '^[0-9]{7}$'),
  PRIMARY KEY (shipment_id, version, seq)
);

CREATE TABLE cargo_line (
  shipment_id text NOT NULL, version int NOT NULL, line_no int NOT NULL,
  description text NOT NULL,
  hs_code     text NOT NULL CHECK (hs_code ~ '^[0-9]{6,10}$'),
  PRIMARY KEY (shipment_id, version, line_no)
);

-- Restricted goods by HS prefix and destination, effective-dated, maintained by compliance.
CREATE TABLE goods_rule (
  rule_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  regime_code text NOT NULL,
  hs_prefix   text NOT NULL,               -- '8457' matches 8457.10, 8457.20 ...
  dest_country char(2),                    -- NULL = any destination
  action      text NOT NULL CHECK (action IN ('PROHIBIT','REVIEW')),
  valid_from  date NOT NULL, valid_to date
);

-- Which cargo lines of the latest snapshot hit a goods rule for the final destination?
SELECT c.shipment_id, c.line_no, c.hs_code, r.regime_code, r.action
FROM cargo_line c
JOIN LATERAL (
  SELECT left(l.discharge_port, 2) AS dest
  FROM shipment_leg l
  WHERE l.shipment_id = c.shipment_id AND l.version = c.version
  ORDER BY l.seq DESC LIMIT 1
) d ON true
JOIN goods_rule r
  ON c.hs_code LIKE r.hs_prefix || '%'
 AND (r.dest_country IS NULL OR r.dest_country = d.dest)
 AND current_date >= r.valid_from AND (r.valid_to IS NULL OR current_date < r.valid_to)
WHERE (c.shipment_id, c.version) = ('SHP-1001', 3);`, note: 'Prefix matching lets one rule cover a heading or a whole chapter. A REVIEW action creates an alert for a person; only PROHIBIT stops automatically.' }
  ]
});
