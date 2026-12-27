IA.register({
  track: 'domain',
  slug: 'sanc-basics',
  title: 'Sanctions basics',
  tagline: 'Sanctions are legal bans on dealing with named people, companies, vessels, sectors or whole countries. Governments use them instead of force. For a company the question on every deal is simple: <b>is any party, place, good or payment touched by a rule of a regime that applies to me?</b>',
  tldr: {
    problem: 'A global carrier or bank is subject to several sanctions regimes at once (UN, US, EU, UK and more). They list different targets, define ownership differently and change without notice. One missed party can mean a frozen cargo, a blocked payment and a penalty even if nobody intended to break the rule.',
    model: 'Three questions per deal. <b>Who?</b> Is any party listed, or owned or controlled by someone listed. <b>Where and what?</b> Is the country embargoed, or the goods or service restricted. <b>Which regime reaches me?</b> By my incorporation, my staff’s nationality, the currency, the origin of the goods. If a prohibition applies you <b>block</b> (freeze and report) or <b>reject</b> (refuse), unless a <b>licence</b> permits the deal.',
    hook: 'Lists tell you the names. The <b>50% rule</b> tells you the names that are not on the list. The <b>nexus</b> tells you which lists matter.',
    facts: [
      { v: '50%', l: 'OFAC 50 Percent Rule: an entity owned 50% or more, directly or indirectly, in aggregate, by blocked persons is itself blocked, even if it is not on the SDN list' },
      { v: '10 years', l: 'OFAC record-keeping period since 12 March 2025 (was 5 years); it follows the US limitation period extended in 2024' },
      { v: '10 business days', l: 'deadline to report blocked property or a rejected transaction to OFAC' }
    ]
  },
  intro: {
    what: 'A sanction is a legal restriction that a government or the UN places on dealing with a target, to change that target’s behaviour or to cut it off from money and goods. The target can be a person, a company, a ship, a sector of an economy or a whole country. Companies do not decide who is sanctioned. Their job is to <b>find out</b> whether a deal touches a target and then to stop it, freeze it or get permission.',
    analogy: { icon: '🚫', title: 'Several bouncers at one door', text: 'Imagine a club door with four bouncers, each holding a different guest ban list and each with different rules about “friends of banned guests”. A guest gets in only if every bouncer who has authority over this door lets them pass. A US bouncer has authority whenever dollars or US people are involved; the EU bouncer whenever the company or the staff are European.' },
    steps: [
      { t: 'Someone issues the rule', d: 'The <b>UN Security Council</b> passes resolutions that member states must implement. The <b>US</b> acts mainly through OFAC (Office of Foreign Assets Control, part of the Treasury), with BIS (Commerce) for export controls and the State Department for arms. The <b>EU</b> Council adopts regulations that apply directly in every member state; each member state enforces them. The <b>UK</b> has its own regime under the Sanctions and Anti-Money Laundering Act 2018, enforced for financial sanctions by OFSI (part of HM Treasury). Switzerland (SECO), Canada, Australia, Japan and others have their own.' },
      { t: 'The rule names a target or an activity', d: '<b>List-based</b>: named persons whose assets must be frozen (US SDN list, EU consolidated list, UK Sanctions List). <b>Comprehensive</b>: almost all dealings with a country or region are banned. <b>Sectoral</b>: only certain dealings, such as new debt, with named firms in a sector (US SSI list). <b>Trade restrictions</b>: bans on exporting or importing certain goods. <b>Services bans</b>: for example the oil price cap.' },
      { t: 'Ownership extends the list', d: 'A listed person’s companies are caught even if nobody listed them. US: <b>50% or more</b> owned in aggregate by blocked persons. EU: <b>50% or more</b>, <b>or controlled</b>. UK: <b>more than 50%</b>, <b>or controlled</b>.' },
      { t: 'You work out which regimes apply to you', d: 'This is the <b>nexus</b> (the legal link). Where the company is incorporated, the nationality and location of staff, the currency of payment, the origin of the goods and where the activity happens.' },
      { t: 'You stop, freeze or get a licence', d: '<b>Block</b> means freeze the property and report it. <b>Reject</b> means refuse to process and report. A <b>licence</b> is the authority’s written permission to do something otherwise banned.' },
      { t: 'You keep the evidence', d: 'Every screening decision and every blocked or rejected item is recorded and kept for years. See <a href="sanc-case-management.html">Alerts, cases &amp; audit</a>.' }
    ],
    widget: 'sanc-basics-intro',
    terms: [
      ['OFAC', 'Office of Foreign Assets Control. The US Treasury office that administers and enforces US economic sanctions.'],
      ['SDN list', 'Specially Designated Nationals and Blocked Persons List. OFAC’s main list. US persons must block the property of anyone on it.'],
      ['asset freeze / blocking', 'The target still owns the asset but nobody may move, use or deal with it. It is not confiscation.'],
      ['designation', 'The act of adding a person, entity or vessel to a sanctions list. Removal is a delisting.'],
      ['nexus', 'The link that brings a deal under a regime’s jurisdiction, for example a US person or a US dollar payment.'],
      ['primary / secondary sanctions', 'Primary: bind persons under the issuer’s jurisdiction. Secondary: threaten foreigners with penalties or listing for dealing with a target, even with no link to the issuer.'],
      ['licence', 'Permission from the authority. A general licence is published for everyone who meets its conditions; a specific licence is granted to one applicant.'],
      ['embargo', 'A broad ban on trade and dealings with a country or territory.']
    ]
  },
  visual: {
    title: 'Is this deal allowed? One deal, three regimes',
    caption: 'You are an EU-incorporated carrier with a UK booking office. Change the facts of the deal and read the outcome per regime and the reason. The strictest regime that applies decides. Move the ownership slider to exactly 50% to see the UK test disagree with the US and EU tests.'
  },
  gotchas: [
    { trap: 'Screening names only against the list', why: 'The list is not complete by design. Under the OFAC 50 Percent Rule a company that is 50% or more owned, directly or indirectly, by one or more blocked persons is blocked even though its name appears nowhere. Example: listed person A owns 30% and listed person B owns 25% of a shipping agent. 30 + 25 = 55%, so the agent is blocked.', fix: 'Screen ownership too. Collect beneficial owners at onboarding (see <a href="sanc-kyc-aml.html">KYC</a>), buy ownership data that already resolves “owned by listed persons”, and re-evaluate when either the list or the ownership changes. The graph calculation is worked through in <a href="sanc-entity-resolution.html">Entity resolution &amp; ownership graphs</a>.' },
    { trap: 'Treating “50%” as the same rule everywhere', why: 'US: 50% <b>or more</b>, ownership only, holdings of different blocked persons are added together. EU: also 50% <b>or more</b> since the Council’s Best Practices of July 2024 (older material still says “more than 50%”), holdings of listed persons added together, and <b>control</b> alone is enough (for example the right to appoint the board). UK: <b>more than</b> 50%, or control, and separate holders are generally not added together. At exactly 50% the US and EU tests are met and the UK ownership test is not. A 30% holder who controls the board is caught in the EU and UK but not by the US 50 Percent Rule.', fix: 'Model ownership percentage and control as separate facts and evaluate one rule per regime. Do not store a single “sanctioned owner” flag.' },
    { trap: '“We are not American, so OFAC does not apply”', why: 'US primary sanctions attach to <b>US persons</b> (citizens and permanent residents anywhere, US-organised entities and their foreign branches, anyone physically in the US) and to conduct with a <b>US nexus</b>. A US dollar wire normally clears through a US correspondent bank, and causing that bank to process a prohibited payment is itself a violation. US-origin goods and technology carry US export rules with them. On top, <b>secondary sanctions</b> can hit a foreign firm with no US link at all.', fix: 'Record currency, clearing route, staff nationality and goods origin on the deal and apply OFAC whenever any of them points to the US. Most global firms simply apply the OFAC lists everywhere.' },
    { trap: 'Assuming intent matters', why: 'OFAC civil penalties are <b>strict liability</b>: you can be penalised without knowing the party was sanctioned. Intent and the quality of your compliance programme affect the <b>size</b> of the penalty, not whether there was a violation. UK civil monetary penalties for financial sanctions have also been strict liability since June 2022. Criminal liability does require intent.', fix: 'Build controls that prevent the transaction, and keep evidence of the screening you did. Good-faith evidence is your mitigation.' },
    { trap: 'Blocking when you should reject, or returning funds you should have blocked', why: 'If a blocked person has an interest in the property, a US person must <b>block</b> it: hold the funds in a blocked account, or hold the cargo, and report. Sending the money back is a violation because it returns property to the target. If no blocked person is involved but the deal is prohibited (for example a service for an embargoed country), you <b>reject</b>: refuse and return, and report the rejection.', fix: 'Make the disposition an explicit decision in the case tool with separate outcomes: release, reject, block. Each has a different operational action and report.' },
    { trap: 'Hard-coding the list of embargoed countries', why: 'Programmes change. Regions are added (parts of Ukraine since 2014 and 2022) and programmes are lifted or narrowed (the US lifted most of its Syria programme in 2025). A constant in code becomes wrong on a date you do not control.', fix: 'Keep countries, regions, ports and their restrictions as effective-dated reference data owned by compliance, with a version on every screening result.' },
    { trap: 'Thinking a listed party means “no contact ever”', why: 'Licences and exemptions exist: humanitarian goods, food and medicine, wind-down periods after a new designation, legal fees. A deal can be legal for a period under a general licence and illegal the day after it expires.', fix: 'Store the licence reference, scope and expiry on the case. Check the expiry at execution time, not only when the booking was accepted.' }
  ],
  scenarios: [
    { title: 'Customer becomes blocked overnight through its parent', symptom: 'A long-standing freight customer is not on any list. On Tuesday OFAC designates an oligarch. On Wednesday a bank rejects the customer’s USD freight payment and asks the carrier why it is dealing with a blocked entity.', cause: 'The oligarch holds 35% directly and 20% through a holding company the oligarch fully owns: 35 + 20 = 55%. The 50 Percent Rule made the customer blocked the moment the owner was listed. Name screening of the customer found nothing because its name is not listed.', fix: 'Screen the owners stored in the customer file, not only the customer name. When a list update arrives, re-screen all stored owners and propagate through the ownership graph. Hold open bookings, apply any wind-down general licence, and report blocked property within 10 business days.' },
    { title: 'EU company told to stop serving Cuba by its US bank', symptom: 'A US bank threatens to close the accounts of an EU logistics firm unless it stops carrying cargo to Cuba. The EU firm’s lawyers say stopping may itself be illegal.', cause: 'A conflict of laws. US sanctions on Cuba apply to US persons and USD clearing. The <b>EU Blocking Statute</b> (Council Regulation (EC) No 2271/96) forbids EU operators from complying with the specific US extraterritorial laws listed in its annex, which cover Cuba and Iran.', fix: 'This is a legal decision, not a system rule. Typical handling: keep the Cuba business free of any US nexus (no USD, no US staff, no US-origin goods), document a commercial reason for any business decision, and take legal advice. The system must support per-regime outcomes instead of one global “blocked country” flag.' },
    { title: 'Tanker cargo above the price cap', symptom: 'An insurer and a ship manager in a price-cap coalition country learn that the crude oil carried on a voyage they serviced was sold above the cap.', cause: 'The oil price cap bans <b>services</b> (shipping, insurance, finance, flagging) for Russian-origin seaborne oil unless the oil is sold at or below a cap. The cap for crude started at USD 60 per barrel in December 2022 and has since been changed by some coalition members, so the current level must be checked per jurisdiction. Service providers rely on <b>attestations</b> passed down the chain.', fix: 'Collect the attestation and the required price information for each voyage before service, keep them for the retention period, and treat missing or implausible attestations as a red flag that stops the service.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'IVAN and OLGA are on the SDN list. The program applies the OFAC 50 Percent Rule over an ownership graph until nothing changes. Which companies end up blocked?', code: `import java.util.*;

public class Main {
    record Stake(String owner, String entity, int pct) {}

    public static void main(String[] a) {
        Set<String> blocked = new TreeSet<>(Set.of("IVAN", "OLGA"));   // listed persons
        List<Stake> stakes = List.of(
            new Stake("IVAN", "ALPHA", 30), new Stake("OLGA", "ALPHA", 25),
            new Stake("IVAN", "BETA", 49),
            new Stake("ALPHA", "GAMMA", 50),
            new Stake("BETA", "DELTA", 90), new Stake("OLGA", "DELTA", 10));
        boolean changed = true;
        while (changed) {                       // repeat until no new entity becomes blocked
            changed = false;
            Map<String, Integer> sum = new TreeMap<>();
            for (Stake s : stakes)
                if (blocked.contains(s.owner())) sum.merge(s.entity(), s.pct(), Integer::sum);
            for (var e : sum.entrySet())
                if (e.getValue() >= 50 && blocked.add(e.getKey())) changed = true;
        }
        blocked.removeAll(Set.of("IVAN", "OLGA"));
        System.out.println(blocked);
    }
}`, options: ['[ALPHA]', '[ALPHA, GAMMA]', '[ALPHA, BETA, DELTA, GAMMA]', '[ALPHA, DELTA, GAMMA]'], answer: 1, run: true, expect: '[ALPHA, GAMMA]', explain: 'ALPHA: 30 + 25 = 55% in aggregate, blocked. BETA: 49%, not blocked. GAMMA is 50% owned by ALPHA, which is now blocked, so GAMMA is blocked (50% counts, and the rule works through indirect ownership). DELTA: BETA is not blocked, so only OLGA’s 10% counts. Note that ownership through a non-blocked company such as BETA is not “diluted through”: OFAC looks at each level in turn.' },
    { kind: 'predict', q: 'A simplified OFAC decision. What does it print for the four deals?', code: `import java.util.*;

public class Main {
    record Deal(String id, boolean sdnParty, int blockedOwnershipPct, boolean embargoedDest, boolean usNexus) {}

    static String ofac(Deal d) {
        if (!d.usNexus()) return "OUT_OF_SCOPE";               // primary sanctions need a US nexus
        if (d.sdnParty() || d.blockedOwnershipPct() >= 50) return "BLOCK";
        if (d.embargoedDest()) return "REJECT";
        return "ALLOW";
    }

    public static void main(String[] a) {
        List<Deal> deals = List.of(
            new Deal("D1", false, 50, false, true),
            new Deal("D2", false, 49, true, true),
            new Deal("D3", true, 0, false, false),
            new Deal("D4", false, 0, false, true));
        StringBuilder sb = new StringBuilder();
        for (Deal d : deals) sb.append(d.id()).append('=').append(ofac(d)).append(' ');
        System.out.println(sb.toString().trim());
    }
}`, options: ['D1=ALLOW D2=REJECT D3=BLOCK D4=ALLOW', 'D1=BLOCK D2=BLOCK D3=BLOCK D4=ALLOW', 'D1=BLOCK D2=REJECT D3=OUT_OF_SCOPE D4=ALLOW', 'D1=REJECT D2=REJECT D3=OUT_OF_SCOPE D4=ALLOW'], answer: 2, run: true, expect: 'D1=BLOCK D2=REJECT D3=OUT_OF_SCOPE D4=ALLOW', explain: 'D1: exactly 50% meets “50% or more”, so block. D2: 49% is below the rule, but the destination is embargoed and no blocked person has an interest, so reject. D3: an SDN party but no US nexus, so US <b>primary</b> sanctions do not apply. A real system would still stop it: other regimes probably list the same person, and secondary sanctions risk remains. D4: nothing fires.' },
    { kind: 'concept', q: 'A listed person owns 30% of a company and has the right to appoint the majority of its board. Under which test is the company treated as sanctioned?', options: ['Only the OFAC 50 Percent Rule', 'The EU and UK ownership-or-control test, but not the OFAC 50 Percent Rule', 'Neither, because 30% is below 50%', 'All three, because any ownership by a listed person is enough'], answer: 1, explain: 'The EU and UK tests are met by <b>control</b> even without majority ownership. The OFAC 50 Percent Rule looks at ownership only. OFAC still warns that such entities may be designated later and urges caution.' },
    { kind: 'concept', q: 'A US bank receives a wire where the beneficiary is on the SDN list. What must it do?', options: ['Return the funds to the sender and report a rejected transaction', 'Process it and file a suspicious activity report afterwards', 'Block the funds in a blocked interest-bearing account and report within 10 business days', 'Ask the sender whether to proceed'], answer: 2, explain: 'A blocked person has an interest in the funds, so they must be frozen, not returned. Returning them would be dealing in blocked property. The funds stay blocked until OFAC licenses their release or the person is delisted.' },
    { kind: 'concept', q: 'What is the difference between a general licence and a specific licence?', options: ['A general licence is for governments; a specific licence is for companies', 'A general licence is published and anyone meeting its terms may rely on it; a specific licence is issued to a named applicant for a named activity', 'A general licence never expires; a specific licence lasts one day', 'There is no practical difference'], answer: 1, explain: 'General licences often cover humanitarian trade or a wind-down period after a designation and often have an expiry date. A specific licence must be applied for and its conditions and reporting duties followed exactly.' },
    { kind: 'concept', q: 'Which statement about the SSI (Sectoral Sanctions Identifications) list is correct?', options: ['Everyone on it is blocked like an SDN', 'It bans only specified dealings, such as new debt or equity of the listed firms, not all business', 'It lists ships that broke the oil price cap', 'It is an EU list'], answer: 1, explain: 'Sectoral sanctions are narrower than blocking. A US person can still do ordinary business with an SSI entity but not the dealings named in the relevant directive. The 50 Percent Rule also applies to SSI entities.' },
    { kind: 'concept', q: 'A German company refuses a contract with an Iranian buyer and tells the buyer in writing: “We cannot proceed because of US sanctions law.” No US nexus exists. What is the specific legal problem?', options: ['None', 'It may breach the EU Blocking Statute, which forbids EU operators from complying with the listed US extraterritorial sanctions', 'It breaches UN sanctions', 'It breaches OFAC rules'], answer: 1, explain: 'Regulation (EC) 2271/96 prohibits compliance with the US laws in its annex. EU firms may still decline business for genuine commercial reasons. This is why the stated reason and its documentation matter.' }
  ],
  interview: [
    { q: 'Explain sanctions to me in one minute.', a: '<p>Sanctions are legal prohibitions on dealing with certain targets, issued by the UN, the US, the EU, the UK and other states as a foreign-policy tool. The main forms are asset freezes on listed persons, embargoes on countries, sectoral restrictions and trade bans on goods. A company must know its counterparties, the countries, the goods and the payment route of each deal, check them against every regime that has jurisdiction over it, and then stop, freeze or get a licence. It must be able to prove later what it checked.</p>', lvl: 'core' },
    { q: 'Who are the main issuers and how do their regimes differ?', a: '<ul><li><b>UN</b>: Security Council resolutions, binding on member states, implemented through national law.</li><li><b>US</b>: OFAC (Treasury) for economic sanctions with the SDN and SSI lists; BIS (Commerce) for export controls and the Entity List; State for arms. Wide reach through US persons, the dollar and US-origin goods, plus secondary sanctions.</li><li><b>EU</b>: Council regulations, directly applicable, one consolidated list, enforcement and penalties by each member state.</li><li><b>UK</b>: own regime since Brexit; OFSI in HM Treasury enforces financial sanctions; a single UK Sanctions List.</li></ul><p>They overlap heavily but never fully. The same person can be listed by one and not another, on different dates.</p>', lvl: 'core' },
    { q: 'What is the OFAC 50 Percent Rule and how does the EU differ?', a: '<p>Any entity owned 50% or more, directly or indirectly, individually or in aggregate, by one or more blocked persons is itself blocked, whether or not it is listed. Example: two SDNs with 25% each make the company blocked. It is ownership only. The EU treats an entity as caught when it is owned 50% or more (the wording since the Council’s Best Practices of July 2024; before that, more than 50%), adding the holdings of listed persons together, <b>or controlled</b> by a listed person. Control includes appointing management or exercising dominant influence. So the percentages now match, and the difference that remains is control: control without ownership triggers the EU test but not the US rule. The UK still says <b>more than</b> 50%, or control.</p>', fu: 'How would you compute this over a deep ownership graph, and when would you recompute it?', lvl: 'core' },
    { q: 'What makes a transaction subject to US sanctions if the company is not American?', a: '<p>A US nexus: a US citizen or green-card holder taking part anywhere in the world, an activity on US soil, a US subsidiary or branch, a payment in US dollars that clears through a US bank, or US-origin goods, software or technology. A non-US person who <b>causes</b> a US person to violate, for example by sending a stripped USD wire, is liable. For Cuba and Iran, foreign entities owned or controlled by US persons are covered as well.</p>', lvl: 'core' },
    { q: 'Primary versus secondary sanctions?', a: '<p>Primary sanctions prohibit conduct by persons under the issuer’s jurisdiction. Secondary sanctions target foreign persons outside that jurisdiction: “if you do significant business with X, you may lose access to the US financial system or be listed yourself.” They are not a fine for a violation; they are a threat of being cut off. They are a main reason non-US banks and carriers follow OFAC lists globally.</p>', lvl: 'core' },
    { q: 'Block versus reject. Give an example of each in shipping and in payments.', a: '<p><b>Block</b>: a blocked person has an interest. Payments: a wire to an SDN is frozen in a blocked account. Shipping: cargo owned by an SDN that is in the possession of a US-nexus carrier is held and reported, not returned to the shipper. <b>Reject</b>: no blocked interest, but the service is prohibited. Payments: a wire for trade with an embargoed region is returned. Shipping: a booking to a port in an embargoed territory is refused. Both are reported to OFAC within 10 business days when US jurisdiction applies.</p>', lvl: 'core' },
    { q: 'What does strict liability mean for system design?', a: '<p>A violation exists if the prohibited deal happened, regardless of intent. So the control must be <b>preventive</b> and sit in the transaction path: no booking confirmation, no loading, no payment release before the screening result is in. A detective report the next morning is not enough for the core flow. And because penalties are reduced for a strong programme, the system must also produce evidence: what was screened, against which list version, with what result, decided by whom.</p>', fu: 'What happens to bookings when the screening service is down? Fail open or fail closed?', lvl: 'deep' },
    { q: 'Why does a global company apply several regimes at once, and what if they conflict?', a: '<p>Because jurisdiction comes from many directions: place of incorporation, each branch, staff nationality, currency, goods origin, port of call. A European carrier with US customers and USD invoices is under EU, UK and US rules together. In practice firms apply the union of all lists as group policy. Conflict arises where one jurisdiction forbids complying with another’s rules: the EU Blocking Statute against certain US sanctions on Cuba and Iran, and similar counter-measures elsewhere. Those cases go to legal, and the system must be able to record a per-regime outcome and a documented decision.</p>', lvl: 'deep' },
    { q: 'How would you model sanctions regimes and lists in a database?', a: '<p>Separate <b>regime</b> (US-OFAC, EU, UK, UN), <b>list</b> (SDN, SSI, EU consolidated), <b>list version</b> with publication and effective timestamps, and <b>list entry</b> with names, aliases, identifiers, addresses, programme codes and entry type (individual, entity, vessel, aircraft). Countries and regions are effective-dated reference data with a restriction type per regime. Ownership is a graph of stakes with percentage, control flag, source and as-of date. Every screening result stores the list version ids it used. Nothing is updated in place; a delisting is a new version.</p>', lvl: 'deep' },
    { q: 'What changed with OFAC record keeping in 2025 and why should an engineer care?', a: '<p>The required retention period went from 5 to 10 years, effective 12 March 2025, in line with the limitation period for sanctions violations that US law extended from 5 to 10 years in April 2024. For engineering this means retention policies, archive storage cost, and the ability to read 10-year-old records: screening requests, list versions, alerts, decisions. Schema evolution and archive formats must keep old evidence readable. Data-protection rules pull the other way, so retention is defined per record type with a legal basis.</p>', lvl: 'deep' },
    { q: 'What is the oil price cap and why is it an unusual sanction?', a: '<p>It does not ban the oil. It bans coalition-country companies from providing services, such as shipping, insurance, brokering and finance, for seaborne Russian oil unless the oil is sold at or below a cap. The aim is to keep oil flowing while limiting revenue. Compliance works through record keeping and attestations along the chain. For a system it means a control on a <b>price fact</b> the carrier does not own, so the design is about collecting and retaining attestations, not about name matching.</p>', lvl: 'deep' },
    { q: 'What is a licence and how does it show up in a system?', a: '<p>An authorisation to do something otherwise prohibited. General licences are published and self-executing; specific licences are applied for. In a system a licence is an entity with regime, number, scope (parties, goods, activity), validity dates and conditions. A hit that is covered by a licence is not a false positive: it is a true match released <b>under licence</b>, with the licence id stored on the decision and checked again at execution time.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Per-regime ownership test (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

/** One rule per regime. Ownership and control are separate facts. */
public sealed interface OwnershipRule permits UsFiftyPercentRule, EuUkOwnershipOrControl {
    boolean caught(List<ListedHolding> holdings);
}

record ListedHolding(String listedPerson, BigDecimal pct, boolean controls) {}

/** OFAC: 50% or more, ownership only, holdings of all blocked persons added together. */
record UsFiftyPercentRule() implements OwnershipRule {
    private static final BigDecimal FIFTY = new BigDecimal("50");
    public boolean caught(List<ListedHolding> h) {
        BigDecimal total = h.stream().map(ListedHolding::pct).reduce(BigDecimal.ZERO, BigDecimal::add);
        return total.compareTo(FIFTY) >= 0;
    }
}

/** EU: 50% or more, holdings added together, or control (Council Best Practices, July 2024).
 *  UK: more than 50%, generally not added together, or control.
 *  Same shape, different parameters: load them per regime and effective date. */
record OwnershipOrControl(boolean inclusive, boolean aggregateHoldings) implements OwnershipRule {
    static final OwnershipOrControl EU = new OwnershipOrControl(true, true);
    static final OwnershipOrControl UK = new OwnershipOrControl(false, false);
    private static final BigDecimal FIFTY = new BigDecimal("50");
    public boolean caught(List<ListedHolding> h) {
        if (h.stream().anyMatch(ListedHolding::controls)) return true;
        BigDecimal owned = aggregateHoldings
            ? h.stream().map(ListedHolding::pct).reduce(BigDecimal.ZERO, BigDecimal::add)
            : h.stream().map(ListedHolding::pct).max(BigDecimal::compareTo).orElse(BigDecimal.ZERO);
        return inclusive ? owned.compareTo(FIFTY) >= 0 : owned.compareTo(FIFTY) > 0;
    }
}`, note: 'Exactly 50.00% returns true for the US and EU rules and false for the UK ownership limb. That boundary is a classic test case.' },
    { title: 'Regimes, lists and versions (Postgres)', lang: 'sql', code: `CREATE TABLE regime (
  regime_code text PRIMARY KEY,            -- 'US_OFAC', 'EU', 'UK', 'UN'
  name        text NOT NULL
);

CREATE TABLE sanctions_list (
  list_code   text PRIMARY KEY,            -- 'OFAC_SDN', 'OFAC_SSI', 'EU_CONSOLIDATED'
  regime_code text NOT NULL REFERENCES regime,
  effect      text NOT NULL CHECK (effect IN ('ASSET_FREEZE','SECTORAL','EXPORT_CONTROL'))
);

CREATE TABLE list_version (
  list_version_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  list_code    text NOT NULL REFERENCES sanctions_list,
  published_at timestamptz NOT NULL,       -- when the authority published it
  loaded_at    timestamptz NOT NULL DEFAULT now(),
  content_hash text NOT NULL,              -- proves which file was loaded
  UNIQUE (list_code, content_hash)         -- loading the same file twice is a no-op
);

CREATE TABLE list_entry (
  list_version_id bigint NOT NULL REFERENCES list_version,
  source_uid   text NOT NULL,              -- the authority's own id for the entry
  entry_type   text NOT NULL CHECK (entry_type IN ('INDIVIDUAL','ENTITY','VESSEL','AIRCRAFT')),
  primary_name text NOT NULL,
  programmes   text[] NOT NULL,
  PRIMARY KEY (list_version_id, source_uid)
);

-- Country and region restrictions are data, effective-dated, never constants in code.
CREATE TABLE territory_restriction (
  regime_code text NOT NULL REFERENCES regime,
  territory   text NOT NULL,               -- ISO country code or a named region
  restriction text NOT NULL CHECK (restriction IN ('COMPREHENSIVE','TARGETED','NONE')),
  valid_from  date NOT NULL,
  valid_to    date,
  PRIMARY KEY (regime_code, territory, valid_from)
);`, note: 'A list version is immutable. A screening result points at the version ids it used, so you can replay a decision years later.' },
    { title: 'Who became blocked through ownership? (Postgres)', lang: 'sql', code: `-- stake(owner_id, entity_id, pct), party(party_id, listed boolean)
-- One level of the OFAC 50 Percent Rule: entities whose blocked owners add up to 50% or more.
-- Run it repeatedly (or wrap it in application code) until no new row appears,
-- because a newly blocked entity can in turn make its own subsidiaries blocked.
WITH blocked AS (
  SELECT party_id FROM party WHERE listed
  UNION
  SELECT entity_id FROM derived_blocked          -- results of earlier rounds
)
SELECT s.entity_id, sum(s.pct) AS blocked_pct
FROM stake s
JOIN blocked b ON b.party_id = s.owner_id
WHERE s.entity_id NOT IN (SELECT party_id FROM blocked)
GROUP BY s.entity_id
HAVING sum(s.pct) >= 50;`, note: 'Iterate to a fixed point. A recursive CTE cannot aggregate inside the recursive term, so the loop usually lives in application code or a procedure.' }
  ]
});
