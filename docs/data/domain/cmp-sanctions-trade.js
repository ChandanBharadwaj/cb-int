IA.register({
  track: 'domain',
  slug: 'cmp-sanctions-trade',
  title: 'Sanctions & trade compliance: India & peers compared',
  tagline: 'The US, EU and UK publish their own sanctions lists and enforce them far beyond their borders. <b>India implements United Nations lists</b> and its own terrorism designations, and controls strategic exports through <b>SCOMET</b>. The same shipment can be legal under one regime and prohibited under another. This page puts the regimes, the Indian laws, the carriers and the Indian logistics players side by side.',
  tldr: {
    problem: 'An engineer who built screening for a European carrier knows OFAC, the EU list and the UK list. Move to an Indian bank, exporter or logistics firm and the vocabulary changes: UAPA, PMLA, FIU-IND, FEMA, DGFT, SCOMET, ICEGATE, IEC. Move to a US firm and it changes again. The mechanics (match, alert, hold, report) stay the same; the lists, thresholds, deadlines, identifiers and reporting channels do not.',
    model: 'Compare every regime on the same rows: <b>who issues</b>, <b>legal basis</b>, <b>lists</b>, <b>ownership rule</b>, <b>enforcer</b>, <b>penalty character</b>, <b>reach</b>. Then ask of any transaction: which regimes have a hook into it (a person, a currency, a good, a port, a flag)? Every regime with a hook is evaluated; the strictest result wins. India adds two things on top: its own laws bind everything on Indian soil, and Indian firms that touch dollars or US goods carry US exposure anyway.',
    hook: 'India’s own lists are short and UN-based. An Indian firm’s real exposure is usually the regimes of the countries whose currency, banks, goods and customers it uses.',
    facts: [
      { v: '3 regimes', l: 'that India joined for export control: MTCR (June 2016), Wassenaar Arrangement (December 2017), Australia Group (January 2018). It is not a member of the Nuclear Suppliers Group' },
      { v: '8 / 8 / 10', l: 'digits of a tariff code in India (ITC-HS), the EU Combined Nomenclature and the US HTS; EU TARIC is also 10. Only the first 6 are the same worldwide' },
      { v: '28 Jan 2026', l: 'date from which the UK Sanctions List is the only UK list of designations; the separate OFSI consolidated list stopped being updated' }
    ]
  },
  intro: {
    what: 'Sanctions are prohibitions on dealing with named parties, places or goods (see <a href="sanc-basics.html">Sanctions basics</a>). Trade compliance adds export controls and customs rules (see <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>). Every country implements these differently. This page compares the home regimes of a European carrier such as <a href="co-maersk.html">Maersk</a> (EU, plus US and UK by reach) with India, with short notes on Switzerland and Singapore, and then compares the companies: the global carriers and the Indian shipping and logistics players.',
    analogy: { icon: '🛂', title: 'Five border guards, one traveller', text: 'A traveller passes five border posts. Each guard has a different list, a different rule for “is this person connected to someone on my list”, and a different punishment. Four of the guards only check people entering their own country. One guard also checks anyone who paid for the ticket in his currency, wherever they travel. Your system is the travel agent who must know all five rule books before selling the ticket.' },
    steps: [
      { t: 'UN: the common floor', d: 'The Security Council decides measures under Chapter VII of the UN Charter. They bind <b>member states</b>, not companies directly. Each state turns them into national law. The UN publishes one consolidated list; it has no enforcement agency of its own.' },
      { t: 'US, EU, UK: autonomous regimes', d: 'These three add their own lists on top of the UN floor. The US (OFAC) reaches furthest: US persons, US dollars, US-origin goods, and secondary sanctions against foreigners. The EU decides by unanimity of member states and enforces through national authorities. The UK has had its own regime since leaving the EU.' },
      { t: 'India: UN lists plus domestic terrorism law', d: 'India implements Security Council lists and has <b>no broad autonomous list programme</b> comparable to OFAC. The tools: the United Nations (Security Council) Act 1947; the Unlawful Activities (Prevention) Act (UAPA), where section 35 lets the government designate terrorist organisations and individuals and <b>section 51A</b> lets it freeze assets and prohibit making funds available; and the Weapons of Mass Destruction Act 2005, amended in 2022 to prohibit <b>financing</b> of proliferation (section 12A).' },
      { t: 'India: money, trade and customs laws', d: 'The Prevention of Money Laundering Act 2002 (PMLA) makes banks and others “reporting entities” that file reports with the Financial Intelligence Unit (FIU-IND); the Directorate of Enforcement investigates. RBI’s KYC Directions require screening against the UN lists. FEMA governs foreign exchange. The Foreign Trade (Development and Regulation) Act gives the DGFT the <b>SCOMET</b> list for dual-use exports. Customs (CBIC) runs the ICEGATE portal and the advance manifest rules.' },
      { t: 'Secondary exposure in practice', d: 'An Indian firm is not bound by US or EU law at home. It is exposed through dollars cleared in New York, US-origin components, EU insurers and ships, and the risk of being designated itself. Russian crude purchases and the Chabahar port project in Iran are the public examples; both are covered below with dates.' },
      { t: 'Same engine, different tables', d: 'For an engineer the lesson is to keep jurisdiction as <b>data</b>: list sources, ownership thresholds, reporting deadlines, identifiers and tariff digits are rows with an effective date, not constants. See the code tabs and <a href="sanc-screening.html">The screening pipeline</a>.' }
    ],
    widget: 'cmp-sanctions-trade-intro',
    terms: [
      ['UAPA s.35 / s.51A', 'Unlawful Activities (Prevention) Act 1967. Section 35: the central government adds terrorist organisations (First Schedule) and individuals (Fourth Schedule). Section 51A: power to freeze funds of listed persons and prohibit making funds available to them; used to implement UN lists.'],
      ['PMLA / FIU-IND / ED', 'Prevention of Money Laundering Act 2002. FIU-IND receives suspicious and cash transaction reports from reporting entities. The Directorate of Enforcement (ED) investigates money laundering and FEMA breaches.'],
      ['FEMA', 'Foreign Exchange Management Act 1999: rules for cross-border payments, export proceeds and foreign investment, administered by RBI and enforced by the ED. A civil regime.'],
      ['DGFT / SCOMET', 'Directorate General of Foreign Trade. SCOMET = Special Chemicals, Organisms, Materials, Equipment and Technologies: India’s dual-use control list, in categories 0 to 8, in Appendix 3 to Schedule 2 of the ITC(HS) classification.'],
      ['CBIC / ICEGATE', 'Central Board of Indirect Taxes and Customs, and its electronic filing gateway for bills of entry (imports), shipping bills (exports) and manifests.'],
      ['IEC / PAN / GSTIN', 'Importer-Exporter Code: the trader identifier issued by DGFT, since 2017 the same 10 characters as the firm’s PAN (tax number). GSTIN: 15-character goods and services tax number that contains the PAN.'],
      ['Secondary sanctions', 'A US tool: threatening non-US persons with penalties or designation for dealing with certain targets, even with no US nexus in the deal.'],
      ['FATF', 'Financial Action Task Force: the body that sets anti-money-laundering standards and assesses countries in “mutual evaluations”.']
    ]
  },
  visual: {
    title: 'Five regimes on the same rows, one shipment through all of them',
    caption: 'Switch the regime to compare it on identical rows. Then pick a scenario below: the same shipment from an Indian port is tested against all five regimes, and each card says whether that regime bites and why.'
  },
  gotchas: [
    { trap: 'Looking for India’s “OFAC list”', why: 'There is none of that kind. India’s designations are the UN Security Council lists, given effect by orders under the UN (Security Council) Act and UAPA section 51A, plus India’s own terrorist organisations and individuals in the UAPA schedules. There is no Indian country embargo programme or sectoral list like the US ones.', fix: 'For Indian law load the UNSC consolidated list and the UAPA schedules, and follow the circulars by which RBI, SEBI and other regulators pass on each list change. Then add the foreign regimes the firm is exposed to as separate sources.' },
    { trap: '“Legal in India” treated as “safe”', why: 'A deal with no Indian prohibition can still breach US law if a dollar payment clears through a US bank, or expose the firm to designation. A public example: on 18 May 2026 OFAC announced a USD 275m settlement with Adani Enterprises Limited over 32 apparent violations of Iran sanctions concerning LPG cargoes paid for in dollars; the company settled without admitting the allegations.', fix: 'Evaluate nexus per transaction: currency and clearing route, origin of goods, nationality of parties and service providers. A regime with a hook is in scope whatever the home law says.' },
    { trap: 'Hard-coding “50%”', why: 'The US rule is 50% <b>or more</b>, aggregated. The EU has also used 50% or more since July 2024, aggregated, <b>or control</b>. The UK uses <b>more than</b> 50% <b>or control</b>. UN texts and Indian orders speak of funds “owned or controlled, directly or indirectly” with no percentage. One constant cannot express that.', fix: 'Store the ownership test per regime: comparison operator, threshold, whether control counts, whether holdings aggregate. Where there is no number, route to review instead of deciding automatically.' },
    { trap: 'Assuming 8 digits mean the same in India and the EU', why: 'India’s ITC-HS and the EU Combined Nomenclature both use 8 digits, but only the first 6 are the international HS. Digits 7 and 8 are national. The US HTS and EU TARIC use 10. A lookup keyed on 8 digits silently mismatches across markets.', fix: 'Key cross-market logic on the 6-digit HS subheading and keep the national code in a separate column with its tariff system and version. Control lists are separate again: SCOMET entries in India, ECCNs in the US, Annex I entries in the EU.' },
    { trap: 'One reporting channel for everything', why: 'In India a suspicious transaction goes to FIU-IND as an STR under PMLA. A match to a UN-listed person goes to the nodal officer under the UAPA section 51A procedure, with the funds frozen. A SCOMET question goes to DGFT. A manifest goes to customs. Different laws, recipients and clocks. The US, EU and UK each have their own set.', fix: 'Model “report type” with jurisdiction, recipient, trigger and deadline as data. See <a href="sanc-case-management.html">Alerts, cases &amp; audit</a> and <a href="sanc-kyc-aml.html">KYC, AML &amp; due diligence</a>.' },
    { trap: 'Treating a list source as permanent', why: 'On 28 January 2026 the UK made the UK Sanctions List its only list; the OFSI consolidated list stopped being updated and new entries use a different identifier. A feed that kept reading the old file would look healthy and be stale. India’s manifest rules (SCMTR) have had their transition dates moved repeatedly through 2026.', fix: 'Treat list sources, formats and filing rules as versioned configuration with an owner who watches the regulator. Alert on “no update for N days” per source.' },
    { trap: 'Trusting the figures on this page next year', why: 'Fleet rankings change monthly, port volumes yearly, sanctions and waivers sometimes weekly. The Russian oil and Chabahar positions changed several times in 2025 and 2026 alone.', fix: 'Every figure here carries its date. Refresh from the public Alphaliner Top 100, the company reports, FATF, RBI, DGFT and CBIC notifications, and OFAC’s recent actions before quoting anything.' }
  ],
  scenarios: [
    { title: 'Clean under Indian law, blocked in New York', symptom: 'An Indian trading firm pays a supplier in the Gulf in US dollars. The payment does not arrive. The US correspondent bank has blocked it and reports it to OFAC. The Indian bank’s screening had cleared the payment.', cause: 'The Indian bank screened against the UN lists, as RBI requires. The supplier was on OFAC’s SDN list only. The dollar leg ran through a US bank, which is a US person and must block. See <a href="bank-payments.html">Payments, clearing &amp; settlement</a> for why a dollar payment almost always touches the US.', fix: 'Screen against the lists of every jurisdiction in the payment chain, chosen by currency and correspondent route, not only by home law. Banks in India commonly load OFAC, EU and UK lists for foreign-currency flows for exactly this reason. Record which list sets were applied and why.' },
    { title: 'Shipping bill stopped for SCOMET', symptom: 'An exporter files a shipping bill for “industrial valves and pumps” to a trading company in a third country. Customs holds the consignment and asks for a SCOMET authorisation.', cause: 'The items fell under a SCOMET category. The exporter’s system mapped only the ITC-HS code, which does not say whether an item is controlled. No classification against the SCOMET list was done, and the end user was a reseller with no stated end use.', fix: 'Add a control-classification step separate from the tariff code: SCOMET entry or “not listed”, end user, end use, and the authorisation number where needed. India also has a catch-all for unlisted items when the exporter knows of a weapons end use. Carriers and forwarders can only use declared data, so they flag high-risk HS codes and destinations for review.' },
    { title: 'A supplier is designated while cargoes are on the water', symptom: 'In October 2025 the US designated Rosneft and Lukoil, with a wind-down period to 21 November 2025. Indian refiners had cargoes from these suppliers at sea and under contract.', cause: 'A designation by a regime that does not bind the buyer at home, but binds its banks, insurers, shipowners and dollar payments. Press reports at the time said Indian refiners cut purchases from the designated suppliers and that imports of Russian crude fell to a multi-year low in December 2025, then recovered through other sellers during 2026.', fix: 'At principle level: re-screen open contracts and cargoes on every list change, use the wind-down period, and decide per cargo with legal. Keep the supplier, the vessel (by IMO number), the insurer and the payment route as separate screened facts, because each can be the one that is hit.' },
    { title: 'The waiver that expired', symptom: 'A logistics project depends on a foreign-law exemption. Operations are planned for a year; the exemption runs for six months.', cause: 'The public example is India’s operation of a terminal at Chabahar port in Iran. It relied on a US exemption granted in 2018. The US revoked it with effect from late September 2025, then granted a six-month waiver. Press reports say that waiver ran to 26 April 2026 and had not been renewed when it lapsed.', fix: 'Model licences and waivers as first-class records with issuer, scope, start and <b>expiry</b>, and make every release that relies on one check the expiry at execution time. Alert well before expiry. A licence is not a permanent clearance.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'One ownership question, four rule sets. What does this print?', code: `import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    enum Test { AT_LEAST, MORE_THAN, NO_NUMBER }
    record OwnershipRule(Test test, int threshold, boolean controlCounts) {
        String apply(int ownedPct, boolean controlled) {
            if (test == Test.NO_NUMBER) return ownedPct > 0 || controlled ? "REVIEW" : "CLEAR";
            boolean owned = test == Test.AT_LEAST ? ownedPct >= threshold : ownedPct > threshold;
            return owned || (controlCounts && controlled) ? "HIT" : "CLEAR";
        }
    }

    public static void main(String[] a) {
        Map<String, OwnershipRule> rules = new LinkedHashMap<>();
        rules.put("US", new OwnershipRule(Test.AT_LEAST, 50, false));
        rules.put("EU", new OwnershipRule(Test.AT_LEAST, 50, true));
        rules.put("UK", new OwnershipRule(Test.MORE_THAN, 50, true));
        rules.put("IN", new OwnershipRule(Test.NO_NUMBER, 0, true));  // UN wording: "owned or controlled", no percentage
        int[][] cases = { { 50, 0 }, { 30, 1 }, { 0, 0 } };            // { owned %, controlled by a listed person? }
        for (int[] c : cases) {
            StringBuilder sb = new StringBuilder(c[0] + "%" + (c[1] == 1 ? "+ctl" : ""));
            rules.forEach((k, r) -> sb.append(' ').append(k).append('=').append(r.apply(c[0], c[1] == 1)));
            System.out.println(sb);
        }
    }
}`, options: ['50% US=HIT EU=HIT UK=CLEAR IN=REVIEW\n30%+ctl US=CLEAR EU=HIT UK=HIT IN=REVIEW\n0% US=CLEAR EU=CLEAR UK=CLEAR IN=CLEAR', '50% US=HIT EU=HIT UK=HIT IN=REVIEW\n30%+ctl US=CLEAR EU=HIT UK=HIT IN=REVIEW\n0% US=CLEAR EU=CLEAR UK=CLEAR IN=CLEAR', '50% US=HIT EU=CLEAR UK=CLEAR IN=CLEAR\n30%+ctl US=HIT EU=HIT UK=HIT IN=REVIEW\n0% US=CLEAR EU=CLEAR UK=CLEAR IN=CLEAR', '50% US=CLEAR EU=CLEAR UK=CLEAR IN=REVIEW\n30%+ctl US=CLEAR EU=HIT UK=HIT IN=REVIEW\n0% US=CLEAR EU=CLEAR UK=CLEAR IN=REVIEW'], answer: 0, run: true, expect: '50% US=HIT EU=HIT UK=CLEAR IN=REVIEW\n30%+ctl US=CLEAR EU=HIT UK=HIT IN=REVIEW\n0% US=CLEAR EU=CLEAR UK=CLEAR IN=CLEAR', explain: 'Exactly 50%: the US rule is “50% or more”, so it hits; so does the EU rule, which has had the same wording since July 2024. The UK says “more than 50%”, so it does not. 30% with control: the US rule ignores control; the EU and UK treat control like ownership. The Indian rule in this model has no percentage, because UN texts say “owned or controlled, directly or indirectly”, so any link is sent to a human instead of being decided by arithmetic. The model is a teaching simplification: real guidance has more factors.' },
    { kind: 'predict', q: 'Indian trader identifiers contain each other. What does this print?', code: `public class Main {
    static final String ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    // GSTIN: 2-digit state code + 10-character PAN + entity number + 'Z' + check character.
    static char checkChar(String first14) {
        int sum = 0;
        for (int i = 0; i < 14; i++) {
            int v = ALPHABET.indexOf(first14.charAt(i)) * (i % 2 == 0 ? 1 : 2);
            sum += v / 36 + v % 36;
        }
        return ALPHABET.charAt((36 - sum % 36) % 36);
    }

    public static void main(String[] a) {
        String gstin = "27AAPFU0939F1ZV";
        String pan = gstin.substring(2, 12);
        String iec = "AAPFU0939F";                       // since 2017 the IEC is the firm's PAN
        System.out.println(gstin.substring(0, 2) + " " + pan + " " + pan.equals(iec));
        System.out.println(checkChar(gstin.substring(0, 14)) + " " + checkChar("27AAPFU0993F1Z"));
    }
}`, options: ['27 AAPFU0939F true\nV P', '27 AAPFU0939F true\nV V', '27A APFU0939F1 false\nV P', '27 AAPFU0939F false\nZ P'], answer: 0, run: true, expect: '27 AAPFU0939F true\nV P', explain: 'A GSTIN is 15 characters: state code (27 is Maharashtra), the 10-character PAN, an entity number, the letter Z and a check character. Characters 3 to 12 are the PAN, and the IEC issued by DGFT has been the PAN since 2017, so one legal entity can be joined across tax, customs and trade data on the PAN. The check character is computed over base 36 with alternating weights 1 and 2; for this widely used sample number it is V. Swapping two digits (0939 to 0993) changes it to P, so the typo is caught at input.' },
    { kind: 'predict', q: 'The same machine declared in three tariffs. What does this print?', code: `import java.util.List;

public class Main {
    record Line(String market, String code) {
        String hs6() { return code.replace(".", "").substring(0, 6); }
        int digits() { return code.replace(".", "").length(); }
    }

    public static void main(String[] a) {
        // The same machining centre declared in three tariffs (national digits are illustrative).
        List<Line> lines = List.of(
            new Line("IN ITC-HS", "8457.10.10"),
            new Line("EU TARIC", "8457.10.10.00"),
            new Line("US HTS", "8457.10.00.25"),
            new Line("IN ITC-HS", "8458.11.00"));
        String ref = lines.get(0).hs6();
        for (Line l : lines)
            System.out.println(l.digits() + " " + l.hs6() + " " + (l.hs6().equals(ref) ? "same-goods-class" : "different"));
        long national = lines.stream().map(Line::code).map(c -> c.replace(".", "").substring(6)).distinct().count();
        System.out.println(national + " distinct national suffixes");
    }
}`, options: ['8 845710 same-goods-class\n10 845710 same-goods-class\n10 845710 same-goods-class\n8 845811 different\n4 distinct national suffixes', '8 845710 same-goods-class\n10 845710 same-goods-class\n10 845710 different\n8 845811 different\n4 distinct national suffixes', '8 845710 same-goods-class\n10 845710 same-goods-class\n10 845710 same-goods-class\n8 845811 different\n3 distinct national suffixes', '10 845710 same-goods-class\n10 845710 same-goods-class\n10 845710 same-goods-class\n10 845811 different\n4 distinct national suffixes'], answer: 0, run: true, expect: '8 845710 same-goods-class\n10 845710 same-goods-class\n10 845710 same-goods-class\n8 845811 different\n4 distinct national suffixes', explain: 'India’s code has 8 digits, TARIC and the US HTS have 10. All three declarations of the machining centre share the 6-digit HS subheading 8457.10, so they compare as the same goods class even though the national digits differ. The lathe (8458.11) is different at 6 digits. The four national suffixes are “10”, “1000”, “0025” and “00”: comparing full codes across markets would find no match at all. Join on HS6; keep the national code for the declaration.' },
    { kind: 'concept', q: 'Which statement about India’s sanctions framework is correct?', options: ['India maintains an autonomous list programme like OFAC’s SDN list', 'India implements UN Security Council lists through domestic law and designates terrorist organisations and individuals under the UAPA; it has no broad autonomous list programme', 'India applies EU sanctions through a treaty', 'Sanctions in India are issued by the Reserve Bank'], answer: 1, explain: 'UN lists are given effect by orders under the UN (Security Council) Act 1947 and the UAPA section 51A procedure. RBI does not issue designations; it requires its regulated entities to screen against them and passes on list updates by circular.' },
    { kind: 'concept', q: 'An Indian exporter wants to ship a controlled machine tool. Which authority and list decide whether an authorisation is needed?', options: ['RBI and the KYC Directions', 'DGFT and the SCOMET list', 'FIU-IND and the PMLA rules', 'CBIC and the GSTIN register'], answer: 1, explain: 'SCOMET is India’s dual-use control list under the foreign trade law, administered by DGFT (with the Department of Atomic Energy for nuclear items and the defence production department for most munitions items). Customs enforces it at the border. The ITC-HS code alone does not answer the question.' },
    { kind: 'concept', q: 'Why can a transaction between an Indian buyer and a Gulf seller fall under US sanctions?', options: ['It cannot', 'Because a US-dollar payment is normally cleared through a US bank, which gives the US jurisdiction over that leg', 'Because India has adopted US law', 'Because the UN enforces US lists'], answer: 1, explain: 'This is primary jurisdiction through US nexus, not secondary sanctions. A non-US person who causes a US bank to process a prohibited payment can be pursued for “causing” a violation. Secondary sanctions are the separate threat of designation for deals with no US nexus at all.' },
    { kind: 'concept', q: 'What was the outcome of the FATF mutual evaluation of India adopted in June 2024?', options: ['India was placed on the grey list', 'India was placed in “regular follow-up”, the lightest follow-up category; the report was published in September 2024', 'India was suspended from FATF', 'No evaluation took place'], answer: 1, explain: 'The report credited a high level of technical compliance and good results in several areas, and asked for improvement in, among others, the supervision of some non-financial sectors, non-profit organisations and the pace of money-laundering prosecutions. Regular follow-up means reporting back after three years.' },
    { kind: 'concept', q: 'Which pair of carriers forms the Gemini Cooperation, and how is MSC positioned (as of 2026)?', options: ['Maersk and MSC; Hapag-Lloyd is alone', 'Maersk and Hapag-Lloyd; MSC operates its network largely on its own', 'CMA CGM and COSCO; Maersk is alone', 'ONE and Evergreen; MSC joined them'], answer: 1, explain: 'Since February 2025: Gemini (Maersk, Hapag-Lloyd), Ocean Alliance (CMA CGM, COSCO with OOCL, Evergreen), Premier Alliance (ONE, HMM, Yang Ming), and MSC, the largest carrier, outside the three.' }
  ],
  interview: [
    { q: 'How does India’s sanctions framework differ from the US, EU and UK ones?', a: '<p>The US, EU and UK run <b>autonomous</b> programmes: their own lists, country and sectoral measures, published ownership rules and dedicated enforcement bodies (OFAC; member-state authorities; OFSI and OTSI). India <b>implements UN Security Council measures</b> through the UN (Security Council) Act 1947 and UAPA section 51A, designates terrorist organisations and individuals itself under UAPA section 35, and prohibits proliferation financing under the WMD Act as amended in 2022. It has no general autonomous programme against countries. Enforcement is spread over the home ministry’s nodal officers, FIU-IND, the Directorate of Enforcement and sector regulators such as RBI and SEBI.</p>', fu: 'So why do Indian banks still screen against OFAC and EU lists?', lvl: 'core' },
    { q: 'Walk me through the Indian laws a compliance engineer meets.', a: '<ul><li><b>UAPA 1967</b>: terrorism designations (s.35) and freezing (s.51A).</li><li><b>UN (Security Council) Act 1947</b>: orders that implement specific UN resolutions.</li><li><b>WMD Act 2005</b> (amended 2022): bans proliferation and its financing; freezing power in s.12A.</li><li><b>PMLA 2002</b>: customer due diligence, record keeping, reports to FIU-IND; ED investigates.</li><li><b>RBI KYC Directions</b>: the 2016 Master Direction was re-issued as entity-wise Directions dated 28 November 2025; they require screening against UN lists and compliance with the s.51A procedure.</li><li><b>FEMA 1999</b>: foreign exchange; realisation of export proceeds; civil penalties.</li><li><b>Foreign Trade (Development and Regulation) Act 1992</b>: DGFT, IEC, export and import policy, SCOMET.</li><li><b>Customs Act 1962</b>: CBIC, bills of entry, shipping bills, manifests.</li></ul>', lvl: 'core' },
    { q: 'What is SCOMET and how does it compare with EU and US export controls?', a: '<p>SCOMET is India’s control list for dual-use and military items: nine categories numbered 0 to 8 (0 nuclear, 1 chemicals, 2 micro-organisms and toxins, 3 materials and equipment, 4 nuclear-related, 5 aerospace, 6 munitions, 8 electronics, computers, sensors and similar; category 7, long reserved, was populated in 2025 with emerging technologies according to DGFT’s published text, which should be checked). Exports need an authorisation from DGFT or the specialised department. The EU equivalent is Annex I of Regulation (EU) 2021/821; the US one is the Commerce Control List with ECCNs. India aligned SCOMET with the regimes it joined: MTCR in 2016, the Wassenaar Arrangement in 2017 and the Australia Group in 2018. The entry numbering differs, so a product needs a classification per market.</p>', fu: 'Is the HS code enough to tell whether an item is on SCOMET?', lvl: 'deep' },
    { q: 'What are secondary sanctions, and how do Indian companies deal with the exposure?', a: '<p>Secondary sanctions threaten a non-US party with penalties or designation for dealing with a target, even where no US person, dollar or good is involved. In practice Indian companies manage three exposures: <b>primary nexus</b> (dollar clearing, US-origin goods), <b>service providers</b> bound by EU, UK or US law (insurers, shipowners, banks), and <b>designation risk</b>. Publicly reported examples: Indian refiners reduced purchases from Rosneft and Lukoil after the US designated them in October 2025; the EU listed the Rosneft-part-owned refiner Nayara Energy in July 2025; the US imposed an extra 25% tariff on Indian goods in August 2025 over Russian oil purchases and removed it in February 2026 under an interim trade arrangement. Press reports citing Kpler still put Russian crude at roughly a third of India’s imports in October 2026. State the principle and the date; do not present any of this as settled.</p>', lvl: 'deep' },
    { q: 'How do the trader and goods identifiers differ between India, the EU and the US?', a: '<ul><li><b>India</b>: IEC (10 characters, equal to the PAN), GSTIN (15 characters, contains the PAN), an authorised-dealer bank code registered with customs; goods by ITC-HS at 8 digits; documents are the bill of entry and the shipping bill, filed on ICEGATE.</li><li><b>EU</b>: EORI number for traders; goods by Combined Nomenclature (8 digits) and TARIC (10); entry summary declaration under ICS2 before loading.</li><li><b>US</b>: importer of record number (usually the tax EIN); goods by HTS (10 digits) for imports and Schedule B for exports; the 24-hour manifest rule and the importer security filing.</li></ul><p>Across all three the first six tariff digits and the IMO number, container number and UN/LOCODE are common. Build cross-market joins on those.</p>', lvl: 'core' },
    { q: 'What is the advance cargo filing regime in India?', a: '<p>The Sea Cargo Manifest and Transhipment Regulations 2018 (SCMTR) replace the older manifest rules. They require carriers and other “authorised sea carriers” to file an arrival manifest electronically with more data elements (including the 6-digit HS code and party details) <b>before departure from the last foreign port of call</b>, and a departure manifest for exports. Implementation has been in transition for years: CBIC extended the transitional provisions several times in 2026 and reports in November 2026 give 31 January 2027 as the latest date for some ports. Compare the US rule (24 hours before loading abroad) and EU ICS2 (before loading for deep-sea containers). Check the current CBIC notification before stating a date.</p>', lvl: 'deep' },
    { q: 'Compare the big container carriers in one line each.', a: '<p>Capacity from the Alphaliner ranking of 10 November 2026 as reported by trans.info, except where noted.</p><ul><li><b>MSC</b> (Geneva; privately owned by the Aponte family): 7.48m TEU, 1,023 ships, 21.5%; the largest; runs outside the three alliances.</li><li><b>Maersk</b> (Copenhagen; listed, family-controlled): 4.71m TEU, 13.5%; integrator strategy; Gemini.</li><li><b>CMA CGM</b> (Marseille; Saadé family): 4.48m TEU, 12.9%; owns CEVA Logistics; Ocean Alliance.</li><li><b>COSCO Shipping</b> (Shanghai; Chinese state-owned; includes OOCL): 3.70m TEU, 10.7%; Ocean Alliance.</li><li><b>Hapag-Lloyd</b> (Hamburg; listed): 2.41m TEU, 6.9%; Gemini; signed an agreement in February 2026 to acquire ZIM, with closing still pending and targeted for early 2027 per ZIM’s filings.</li><li><b>ONE</b> (Singapore; joint venture of the Japanese lines NYK, MOL and K Line, operating since 2018): about 2.2m TEU, sixth (mid-2026 snapshots); Premier Alliance.</li><li><b>Evergreen</b> (Taiwan; listed): about 2.0m TEU, seventh (mid-2026 snapshots); Ocean Alliance.</li></ul>', lvl: 'core' },
    { q: 'Who are the Indian shipping and logistics players?', a: '<ul><li><b>Shipping Corporation of India</b>: state-controlled, listed; a mixed fleet of tankers, bulk carriers and some container ships. Its privatisation has been discussed for years; check the current status.</li><li><b>Bharat Container Shipping Line</b>: a planned national container line. Announced in October 2025; a memorandum to form the joint venture was signed on 3 February 2026 by CONCOR, SCI and port authorities. Treat it as being set up until operations are confirmed.</li><li><b>Adani Ports and SEZ</b>: the largest private port operator; reported 500.8 million tonnes of cargo in FY2025-26 (year to 31 March 2026).</li><li><b>JNPA</b> (Jawaharlal Nehru Port, Navi Mumbai): the largest state-owned container port; reported 8.17 million TEU in FY2025-26.</li><li><b>Container Corporation of India</b> (CONCOR): a public-sector company under the railways ministry that runs rail-linked inland container depots.</li><li><b>DP World</b>: the Dubai-based operator runs container terminals at several Indian ports, including Nhava Sheva, Mundra, Chennai and Cochin.</li><li><b>Forwarders</b>: Indian groups such as Allcargo, and the Indian arms of global forwarders such as DHL Global Forwarding, Kuehne+Nagel and DSV.</li></ul>', lvl: 'core' },
    { q: 'Who hires engineers with denied-party screening experience?', a: '<p><b>Banks</b> and payment firms (the largest employers of this skill: payment and customer screening, see <a href="bank-payments.html">Payments</a>). <b>Fintechs</b> that need KYC and screening for onboarding. <b>Exporters and manufacturers</b> with export-control duties. <b>Carriers, forwarders and port operators</b>. <b>IT services firms</b> that build these systems for global clients. And <b>vendors</b>: list and data providers such as LSEG World-Check and Dow Jones Risk &amp; Compliance; screening engines such as LexisNexis Bridger and Firco (Fircosoft); trade-compliance suites such as Descartes Visual Compliance, SAP Global Trade Services and Oracle Global Trade Management. What transfers: fuzzy matching, alert workflow, audit, idempotent re-screening. What must be relearned: the local lists, laws, identifiers and reports.</p>', lvl: 'core' },
    { q: 'What would you have to relearn moving from an EU carrier to an Indian bank or logistics firm?', a: '<ul><li><b>Lists</b>: UNSC and UAPA schedules as the legal baseline; foreign lists by exposure.</li><li><b>Reports</b>: STR and cash transaction reports to FIU-IND under PMLA; the s.51A freeze procedure; no OFAC-style blocked-property report unless a US nexus exists.</li><li><b>Identifiers</b>: PAN, IEC, GSTIN, CIN for companies, Aadhaar-based KYC for individuals (with its legal limits).</li><li><b>Names</b>: transliteration from several scripts, single-name individuals, father’s name as an identifier, initials before the name in the south. Matching rules tuned on European names will underperform. See <a href="sanc-screening.html">The screening pipeline</a>.</li><li><b>Money and dates</b>: financial year April to March; amounts in lakh and crore; one time zone (IST); holidays that differ by state.</li><li><b>Regulator style</b>: frequent circulars and master directions; rules arrive as notifications with short lead times, so rule tables with effective dates matter even more.</li></ul>', lvl: 'deep' },
    { q: 'How do you design one screening platform for several jurisdictions?', a: '<p>Keep one engine and make jurisdiction data. Tables for: <b>list sources</b> (regime, URL, format, identifier scheme, valid-from); <b>applicability rules</b> that map transaction facts (currency, party country, goods origin, flag, port) to the regimes in scope; <b>ownership tests</b> per regime; <b>report types</b> with recipient and deadline; <b>tariff systems</b> with digit length. Every decision stores the regime set and the rule versions used, so it can be reproduced. The strictest outcome across regimes in scope wins, and conflicts of law (for example blocking statutes) are escalated to people, not coded. The two code tabs show the shape.</p>', fu: 'A regime changes its list source next month. What do you deploy?', lvl: 'deep' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><p>Public sources read in December 2026. Positions on sanctions change quickly; check before relying on any of them.</p><ul><li><a href="https://data.consilium.europa.eu/doc/document/ST-11623-2024-INIT/en/pdf" target="_blank" rel="noopener">Council of the EU, Best Practices, 11623/24</a> and <a href="https://www.akingump.com/en/insights/alerts/eu-publishes-new-best-practices-guidance-including-updated-ownership-test-and-additional-control-guidance" target="_blank" rel="noopener">Akin’s summary of the updated ownership test</a> (3 July 2024: 50% or more, aggregated)</li><li><a href="https://www.fatf-gafi.org/en/publications/Mutualevaluations/India-MER-2024.html" target="_blank" rel="noopener">FATF: India mutual evaluation report</a> (adopted June 2024, published September 2024) and the <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2056773" target="_blank" rel="noopener">Government of India press release on it</a></li><li><a href="https://website.rbi.org.in/documents/d/rbi/commercial-banks-know-your-customer" target="_blank" rel="noopener">RBI: Commercial Banks – Know Your Customer Directions</a> (dated 28 November 2025) and an <a href="https://website.rbi.org.in/documents/d/rbi/implementationofsection51aofuapa196724102025" target="_blank" rel="noopener">RBI circular on implementation of UAPA section 51A</a> (October 2025)</li><li><a href="https://ifsca.gov.in/Document/Legal/18-11-2024-circular-procedure-for-implementation-of-section-51a-of-the-uapa-change-in-cno18112024021050.pdf" target="_blank" rel="noopener">IFSCA circular on the section 51A procedure</a> (November 2024; refers to the home ministry order of 2 February 2021)</li><li><a href="https://content.dgft.gov.in/Website/Chapter_10_Revised_FTP_v1.2.2.pdf" target="_blank" rel="noopener">DGFT: Foreign Trade Policy chapter 10 on SCOMET</a> and the <a href="https://www.mea.gov.in/images/NCSTC-2025-Handbook-on-Indias-Strategic-Trade-Control-System.pdf" target="_blank" rel="noopener">2025 handbook on India’s strategic trade control system</a></li><li><a href="https://a2ztaxcorp.net/cbic-extends-sea-cargo-manifest-and-transshipment-scmtr-transitional-deadline-to-31-january-2027/" target="_blank" rel="noopener">Report on the CBIC extension of the SCMTR transition</a> (November 2026)</li><li><a href="https://www.gov.uk/guidance/moving-to-a-single-list-for-uk-sanctions-designations-28-january-2026" target="_blank" rel="noopener">UK government: moving to a single list for UK sanctions designations</a> (28 January 2026)</li><li><a href="https://ofac.treasury.gov/recent-actions/20260518" target="_blank" rel="noopener">OFAC recent actions, 18 May 2026</a> (settlement with Adani Enterprises Limited)</li><li><a href="https://themoscowtimes.com/2025/12/30/indias-russian-oil-imports-set-to-fall-to-lowest-level-since-2022-bloomberg-a91589" target="_blank" rel="noopener">Report on Indian imports of Russian oil</a> (December 2025) and <a href="https://theprint.in/economy/indias-crude-imports-set-to-record-highest-ever-5-4-5-6-mn-b-d-in-october-as-refiners-diversify-supplies/3086310/" target="_blank" rel="noopener">ThePrint on India’s crude imports</a> (October 2026, citing Kpler)</li><li><a href="https://www.aljazeera.com/economy/2026/2/2/trump-to-slash-us-tariffs-on-india-from-50-percent-to-18-percent" target="_blank" rel="noopener">Al Jazeera on the US&ndash;India tariff arrangement</a> (February 2026) and <a href="https://www.aljazeera.com/news/2026/4/29/is-indias-chabahar-dream-in-iran-dead" target="_blank" rel="noopener">on the Chabahar waiver</a> (April 2026)</li><li><a href="https://trans.info/en/ten-shipowners-control-85-per-cent-of-the-market-msc-is-pulling-away-from-its-rivals-whilst-orders-are-breaking-records-513796" target="_blank" rel="noopener">trans.info on the Alphaliner ranking</a> (10 November 2026), <a href="https://container-news.com/largest-container-shipping-companies-at-the-end-of-h1-2026/" target="_blank" rel="noopener">Container News on the largest carriers</a> (end of June 2026) and the <a href="https://alphaliner.axsmarine.com/PublicTop100/" target="_blank" rel="noopener">public Alphaliner Top 100</a> (live)</li><li><a href="https://www.hapag-lloyd.com/en/services-information/news/2026/02/hapag-lloyd-signs-merger-agreement-with-zim.html" target="_blank" rel="noopener">Hapag-Lloyd: merger agreement with ZIM</a> (February 2026)</li><li><a href="https://www.maritimegateway.com/india-launches-bharat-container-shipping-line-jv-with-mou-signing" target="_blank" rel="noopener">Maritime Gateway on the Bharat Container Shipping Line memorandum</a> (February 2026)</li><li><a href="https://www.adaniports.com/newsroom/media-releases/apsez-fy26-revenue-grows-25-outperforms-guidance" target="_blank" rel="noopener">Adani Ports and SEZ: FY26 results release</a> (year to 31 March 2026) and <a href="https://indianinfrastructure.com/2026/04/02/jnpa-sets-new-record-with-102-mt-cargo-handling-in-2025-26/" target="_blank" rel="noopener">Indian Infrastructure on JNPA’s FY2025-26 volumes</a></li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Jurisdiction as data: rules keyed by regime and effective date (Java 21)', lang: 'java', code: `import java.time.LocalDate;
import java.util.*;

public enum Regime { UN, US, EU, UK, IN, CH, SG }

/** Facts of a transaction that can give a regime a hook. */
public record Nexus(String currency, Set<String> partyCountries, Set<String> goodsOrigins,
                    Set<String> portCountries, Set<String> flagCountries, String bookingEntityCountry) {}

/** When does a regime apply? Stored per regime with validity, loaded from the database. */
public record ApplicabilityRule(Regime regime, LocalDate validFrom, LocalDate validTo,
                                Set<String> currencies, Set<String> countries) {
    boolean active(LocalDate on) { return !on.isBefore(validFrom) && (validTo == null || !on.isAfter(validTo)); }

    boolean hooks(Nexus n) {
        if (currencies.contains(n.currency())) return true;                       // e.g. USD -> US
        if (countries.contains(n.bookingEntityCountry())) return true;            // home law of the contracting entity
        return intersects(countries, n.partyCountries()) || intersects(countries, n.goodsOrigins())
            || intersects(countries, n.portCountries()) || intersects(countries, n.flagCountries());
    }
    private static boolean intersects(Set<String> a, Set<String> b) { return !Collections.disjoint(a, b); }
}

/** Ownership test differs per regime; where there is no number, people decide. */
public sealed interface OwnershipTest permits Threshold, OwnedOrControlled {
    Outcome apply(int aggregatedPct, boolean controlled);
    enum Outcome { CLEAR, HIT, REVIEW }
}
record Threshold(int pct, boolean inclusive, boolean controlCounts) implements OwnershipTest {
    public Outcome apply(int owned, boolean controlled) {
        boolean hit = inclusive ? owned >= pct : owned > pct;
        return hit || (controlCounts && controlled) ? Outcome.HIT : Outcome.CLEAR;
    }
}
record OwnedOrControlled() implements OwnershipTest {                              // UN-derived wording
    public Outcome apply(int owned, boolean controlled) {
        return owned > 0 || controlled ? Outcome.REVIEW : Outcome.CLEAR;
    }
}

final class RegimeSelector {
    private final List<ApplicabilityRule> rules;
    RegimeSelector(List<ApplicabilityRule> rules) { this.rules = List.copyOf(rules); }

    /** UN applies everywhere through national law; the others apply when they have a hook. */
    EnumSet<Regime> inScope(Nexus n, LocalDate on) {
        EnumSet<Regime> out = EnumSet.of(Regime.UN);
        for (ApplicabilityRule r : rules) if (r.active(on) && r.hooks(n)) out.add(r.regime());
        return out;
    }
}

// Configuration, not code:
//   US: Threshold(50, true,  false)   "50% or more", aggregated, control alone is not enough
//   EU: Threshold(50, true,  true)    "50% or more" (since July 2024), aggregated, or control
//   UK: Threshold(50, false, true)    "more than 50%" or control
//   IN: OwnedOrControlled()           review, no automatic percentage`, note: 'The selector answers “which rule books apply to this deal on this date”. The screening engine then runs the list sets of those regimes and takes the strictest outcome. Adding Switzerland or Singapore is a new row, not a new branch.' },
    { title: 'List sources, tariff systems and report types per market (Postgres)', lang: 'sql', code: `-- Everything that differs by jurisdiction is a row with a validity period.
CREATE TABLE list_source (
  source_id    text PRIMARY KEY,                 -- 'UK_SANCTIONS_LIST'
  regime       text NOT NULL,                    -- 'UK'
  issuer       text NOT NULL,
  id_scheme    text NOT NULL,                    -- how the source identifies an entry
  valid_from   date NOT NULL,
  valid_to     date,
  max_age_hours int NOT NULL                     -- alert when no successful load for this long
);

INSERT INTO list_source VALUES
  ('UN_CONSOLIDATED',      'UN', 'UN Security Council',              'UN reference number', '2000-01-01', NULL, 48),
  ('US_SDN',               'US', 'OFAC',                             'OFAC uid',            '2000-01-01', NULL, 24),
  ('EU_CONSOLIDATED',      'EU', 'European Commission',              'EU reference number', '2000-01-01', NULL, 24),
  ('UK_OFSI_CONSOLIDATED', 'UK', 'OFSI',                             'OFSI group id',       '2000-01-01', '2026-01-27', 24),
  ('UK_SANCTIONS_LIST',    'UK', 'FCDO',                             'UKSL unique id',      '2021-01-01', NULL, 24),
  ('IN_UAPA_SCHEDULES',    'IN', 'Ministry of Home Affairs',         'schedule serial',     '2000-01-01', NULL, 72);

CREATE TABLE tariff_system (
  market text PRIMARY KEY, name text NOT NULL, digits int NOT NULL
);
INSERT INTO tariff_system VALUES ('IN', 'ITC-HS', 8), ('EU', 'TARIC', 10), ('US', 'HTS', 10);

CREATE TABLE report_type (
  code       text PRIMARY KEY,
  regime     text NOT NULL,
  recipient  text NOT NULL,
  trigger_event text NOT NULL,
  valid_from date NOT NULL
);
INSERT INTO report_type VALUES
  ('IN_STR',        'IN', 'FIU-IND',                    'suspicious transaction (PMLA)',              '2005-07-01'),
  ('IN_51A_FREEZE', 'IN', 'UAPA nodal officer',         'match to a UN-listed or UAPA-designated person', '2021-02-02'),
  ('US_BLOCKING',   'US', 'OFAC',                       'blocked property',                           '2000-01-01'),
  ('UK_OFSI',       'UK', 'OFSI',                       'frozen assets or suspected breach',          '2016-03-31');

-- Sources that should be loading today but have gone quiet: the "stale list" incident, caught by a query.
SELECT s.source_id, s.regime, max(l.loaded_at) AS last_load
FROM list_source s
LEFT JOIN list_load l ON l.source_id = s.source_id AND l.status = 'OK'
WHERE current_date >= s.valid_from AND (s.valid_to IS NULL OR current_date <= s.valid_to)
GROUP BY s.source_id, s.regime, s.max_age_hours
HAVING max(l.loaded_at) IS NULL OR max(l.loaded_at) < now() - make_interval(hours => s.max_age_hours);

-- Cross-market goods join: always on the 6-digit HS subheading, never on the national code.
SELECT a.declaration_id AS india_export, b.declaration_id AS eu_import
FROM declaration a
JOIN declaration b ON left(a.tariff_code, 6) = left(b.tariff_code, 6) AND a.container_no = b.container_no
WHERE a.market = 'IN' AND b.market = 'EU';`, note: 'The UK rows show a real change: the OFSI consolidated list ended on 27 January 2026 and the UK Sanctions List became the only source the next day. With validity dates the switch is a data change. Tables list_load and declaration are assumed to exist.' }
  ]
});
