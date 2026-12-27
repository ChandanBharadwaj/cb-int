IA.register({
  track: 'domain',
  slug: 'sanc-kyc-aml',
  title: 'KYC, AML & due diligence',
  tagline: '<b>KYC</b> (know your customer) is finding out who a customer really is and who owns it. <b>AML</b> (anti-money laundering) is the wider duty to prevent criminals from using your business to make dirty money look clean: assess risk, watch behaviour, and report suspicion to the authorities.',
  tldr: {
    problem: 'Criminals need legitimate businesses to move and disguise money. A bank or trading firm that cannot say who its customer is, who owns it and whether its activity makes sense becomes the tool, and is fined for weak controls even if no laundering is ever proven.',
    model: 'A <b>risk-based</b> cycle. <b>Identify and verify</b> the customer and its <b>beneficial owners</b> → <b>rate the risk</b> (who, where, what product, which channel) → apply matching <b>due diligence</b> (simplified, standard, enhanced) → <b>monitor</b> transactions against the expected profile → investigate alerts → file a <b>suspicious activity report</b> with the financial intelligence unit → <b>review</b> the customer periodically or when something changes.',
    hook: 'Sanctions screening asks “is this party on a list?” and the answer forbids the deal. AML asks “does this behaviour make sense for this customer?” and the answer triggers a report. Different question, different outcome, shared customer data.',
    facts: [
      { v: '25%', l: 'common beneficial-ownership threshold (US CDD rule: 25% or more of equity, plus one controlling person; EU: 25%), compared with 50% for the sanctions ownership rules' },
      { v: '40', l: 'FATF Recommendations: the global standard that national AML laws implement' },
      { v: '3', l: 'classic stages of money laundering: placement, layering, integration' }
    ]
  },
  intro: {
    what: '<b>Money laundering</b> is making the proceeds of crime look legitimate. <b>Terrorist financing</b> is providing money for terrorism; the money may be clean at the start, so the concern is the destination. Laws make banks and other “obliged entities” act as gatekeepers. They must know their customers, understand what normal activity looks like for each, notice what does not fit and report it. This page covers that duty and how it differs from the list screening in <a href="sanc-screening.html">The screening pipeline</a>.',
    analogy: { icon: '🏠', title: 'A landlord who must know the tenant', text: 'A careful landlord checks the tenant’s identity, asks what the flat will be used for, and notices if twenty strangers start arriving at night. The landlord does not need proof of a crime to tell the police that something is odd. But the landlord must not warn the tenant that the police were told.' },
    steps: [
      { t: 'Identify and verify', d: 'Collect who the customer is (name, date of birth or registration number, address) and <b>verify</b> it against reliable independent sources: identity documents, company registers. For a company, find the natural persons who ultimately own or control it: the <b>beneficial owners</b>.' },
      { t: 'Understand the business', d: 'Purpose of the relationship, expected activity (volumes, countries, counterparties), <b>source of funds</b> (where the money in this transaction comes from) and, for higher risk, <b>source of wealth</b> (how the person became wealthy at all).' },
      { t: 'Rate the risk', d: 'Combine customer type, geography, product and delivery channel into a rating. Screen for <b>PEPs</b> (politically exposed persons), sanctions and adverse media.' },
      { t: 'Apply the matching level of diligence', d: '<b>Simplified</b> for clearly low risk, <b>standard CDD</b> for most, <b>enhanced (EDD)</b> for high risk: more documents, senior management approval, closer monitoring.' },
      { t: 'Monitor', d: 'Compare transactions with the expected profile and with known patterns (scenarios). Unusual activity raises an alert that an investigator reviews.' },
      { t: 'Report and refresh', d: 'If suspicion remains, file a SAR or STR with the national financial intelligence unit, without telling the customer. Re-check the customer on a schedule or when a trigger event occurs.' }
    ],
    widget: 'sanc-kyc-aml-intro',
    terms: [
      ['CDD / EDD / SDD', 'Customer due diligence: the standard checks. Enhanced due diligence: extra checks for high risk. Simplified due diligence: reduced checks where the law allows for low risk.'],
      ['beneficial owner (UBO)', 'The natural person who ultimately owns or controls a customer, directly or through other entities.'],
      ['PEP', 'Politically exposed person: someone with a prominent public function (minister, senior official, judge, state-company executive), plus family members and close associates. Higher corruption risk, not a ban.'],
      ['FATF', 'Financial Action Task Force. The intergovernmental body that sets the AML standard and assesses countries against it.'],
      ['predicate offence', 'The underlying crime that produced the money: fraud, corruption, drug trafficking, tax crime and so on.'],
      ['SAR / STR', 'Suspicious activity report / suspicious transaction report, filed with the FIU.'],
      ['FIU', 'Financial intelligence unit. The national agency that receives and analyses reports, for example FinCEN in the US.'],
      ['tipping off', 'Telling the customer, or anyone who might tell them, that a report was filed or an investigation is under way. It is prohibited.']
    ]
  },
  visual: {
    title: 'Customer risk rating',
    caption: 'Set the risk factors of a new customer. The score, the rating, the due-diligence level and the review cycle update. Two factors act as <b>overrides</b>: a PEP or a high-risk jurisdiction forces enhanced due diligence whatever the total says. The weights and cycles are a typical illustration; each firm defines and documents its own.'
  },
  gotchas: [
    { trap: 'Confusing the 25% and 50% ownership thresholds', why: 'They answer different questions. <b>25%</b> (AML): which natural persons must I <b>identify</b> as beneficial owners. <b>50%</b> (sanctions): is this entity itself <b>treated as sanctioned</b> because of its owners. A listed person holding 30% is a beneficial owner you must record, but does not make the company blocked under the OFAC 50 Percent Rule.', fix: 'Store ownership as a graph with exact percentages and compute both views from it. Collecting owners down to 25% (or lower for high risk) is what makes the sanctions ownership test possible at all.' },
    { trap: 'Multiplying through the chain and stopping there', why: 'Effective ownership multiplies along a path (60% of a holding that owns 50% = 30%) and adds across paths. But <b>control</b> does not dilute: someone with 51% of each of three layers owns only about 13% economically (0.51 × 0.51 × 0.51) and still controls the bottom company completely.', fix: 'Compute both: economic interest (multiply and add) and control (majority at each level, voting rights, right to appoint directors). If nobody passes the threshold, record the senior managing official as the fallback, as the rules require. Try both calculations in <a href="sanc-entity-resolution.html">Entity resolution &amp; ownership graphs</a>.' },
    { trap: 'Treating a PEP as a sanctions hit', why: 'Being a PEP is legal. The rule is enhanced due diligence: establish source of wealth and funds, get senior management approval, monitor more closely. Refusing all PEPs (“de-risking”) is not what the standard asks.', fix: 'Separate lists and separate workflows: a sanctions match stops the transaction; a PEP match raises the risk rating and the diligence level.' },
    { trap: 'KYC as a one-off onboarding task', why: 'Owners change, businesses change, a customer becomes a PEP after an election. A file that was right three years ago can be wrong today.', fix: 'Periodic review by risk (commonly every 1, 3 and 5 years for high, medium and low risk; this is industry practice, not a legal constant) plus <b>event-driven</b> review on triggers: ownership change, adverse media, unusual activity, a screening hit. “Perpetual KYC” means driving reviews mainly from such events and data feeds.' },
    { trap: 'Fixed thresholds that criminals know', why: 'Cash reporting limits are public (for example USD 10,000 for US currency transaction reports). Splitting deposits to stay below the limit is called <b>structuring</b> (or smurfing) and is itself an offence in the US. A rule that looks only at single transactions never sees it.', fix: 'Scenarios aggregate over time windows and related accounts: several deposits just under the limit within days, many payers into one account, rapid in-and-out movement.' },
    { trap: 'Telling the customer why the payment is delayed', why: 'If a SAR was filed, saying “your payment is with our financial crime team” can be <b>tipping off</b>, a criminal offence in many jurisdictions. Front-office staff and automated messages are the usual leak.', fix: 'Restrict SAR case data to the investigation team, use neutral wording in customer-facing channels, and keep SAR flags out of general-purpose data stores, logs and analytics exports.' },
    { trap: 'Assuming these duties apply to every company the same way', why: 'AML laws name the “obliged entities”: banks, payment firms, insurers, certain professions, dealers in high-value goods. An ocean carrier is generally not one of them, while its banks are. Sanctions law, in contrast, binds everyone.', fix: 'Know your own regulatory status. A non-obliged company still does counterparty due diligence because sanctions, bribery and its banks’ expectations require it, and because the criminal money-laundering offences apply to anyone.' }
  ],
  scenarios: [
    { title: 'Deposits just under the limit', symptom: 'A small retail customer makes cash deposits of 9,500, 9,800 and 9,000 on three consecutive days, at three branches. No single deposit triggers the cash report.', cause: 'Structuring: 9,500 + 9,800 + 9,000 = 28,300, deliberately split below a 10,000 reporting limit. The single-transaction rule cannot see it.', fix: 'A scenario that sums cash deposits per customer over a rolling window and counts those just below the limit. The alert goes to an investigator; if no legitimate explanation exists, a SAR is filed. The customer is not told.' },
    { title: 'Trade-based money laundering through invoices', symptom: 'A trading company receives payment of USD 500,000 for a container of goods whose market value is about USD 100,000. The same shipment is financed twice with two banks using the same bill of lading.', cause: 'Two classic <b>trade-based money laundering</b> (TBML) techniques. <b>Over-invoicing</b> moves 400,000 of value from the buyer’s country to the seller under cover of trade. <b>Multiple invoicing</b> reuses one shipment to justify several payments. Others: under-invoicing (value moves the other way), phantom shipments (no goods at all), and false description of goods.', fix: 'Banks in trade finance compare unit prices with reference prices, check that the vessel and container actually moved (the bill of lading number, the container number’s check digit and tracking), and check for duplicate documents. Carrier data is the ground truth here, which is why banks ask for it. See <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>.' },
    { title: 'Beneficial owner hidden behind layers', symptom: 'A new corporate customer declares “no beneficial owner above 25%”. The register shows four shareholders with 24% each and a small remainder. Later, adverse media links all four holding companies to one person.', cause: 'Deliberate fragmentation below the threshold: 4 × 24% = 96% held through four vehicles controlled by the same individual. Each stake was checked on its own.', fix: 'Resolve ownership to natural persons and aggregate per person across paths. Treat “just under threshold” patterns, nominee shareholders, and layers in secrecy jurisdictions as high-risk indicators that lower the threshold you apply and trigger EDD.' },
    { title: 'Review backlog after a risk-model change', symptom: 'A new risk model re-rates 15% of customers from medium to high overnight. All of them are now overdue for an annual review and for EDD. The team cannot process them and the regulator sees thousands of overdue high-risk files.', cause: 'The model change was deployed without an impact simulation or a transition plan.', fix: 'Simulate rating changes on the full book before release, phase the migration with documented priorities (highest risk first), and track overdue reviews by age. Model changes go through governance like any other control change.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Effective (indirect) ownership of CUSTOMER through an ownership chain, with a 25% beneficial-owner threshold. What is printed?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Stake(String owner, String entity, String pct) {}

    static final List<Stake> STAKES = List.of(
        new Stake("ANNA", "HOLDCO", "60"), new Stake("BORIS", "HOLDCO", "40"),
        new Stake("HOLDCO", "CUSTOMER", "50"),
        new Stake("BORIS", "CUSTOMER", "10"), new Stake("CLARA", "CUSTOMER", "20"),
        new Stake("FUND", "CUSTOMER", "20"));

    // effective ownership of target by owner = sum over all paths of the product of the stakes
    static BigDecimal effective(String owner, String target) {
        BigDecimal total = BigDecimal.ZERO;
        for (Stake s : STAKES) {
            if (!s.owner().equals(owner)) continue;
            BigDecimal f = new BigDecimal(s.pct()).movePointLeft(2);
            total = total.add(s.entity().equals(target) ? f : f.multiply(effective(s.entity(), target)));
        }
        return total;
    }

    public static void main(String[] a) {
        BigDecimal threshold = new BigDecimal("0.25");
        for (String p : List.of("ANNA", "BORIS", "CLARA")) {
            BigDecimal e = effective(p, "CUSTOMER");
            System.out.println(p + " " + e.movePointRight(2).stripTrailingZeros().toPlainString() + "% "
                + (e.compareTo(threshold) >= 0 ? "UBO" : "-"));
        }
    }
}`, options: ['ANNA 30% UBO\nBORIS 30% UBO\nCLARA 20% -', 'ANNA 60% UBO\nBORIS 50% UBO\nCLARA 20% -', 'ANNA 30% UBO\nBORIS 20% -\nCLARA 20% -', 'ANNA 30% UBO\nBORIS 10% -\nCLARA 20% -'], answer: 0, run: true, expect: 'ANNA 30% UBO\nBORIS 30% UBO\nCLARA 20% -', explain: 'ANNA: 60% × 50% = 30%. BORIS: 40% × 50% = 20% through HOLDCO plus 10% directly = 30%. CLARA: 20% directly, below 25%. Ownership multiplies along a path and adds across paths. Looking only at direct shareholders would miss both ANNA and BORIS. Note also that ANNA controls HOLDCO (60%), and HOLDCO is the largest shareholder: control analysis is a separate question.' },
    { kind: 'predict', q: 'A structuring scenario over cash deposits. What is printed?', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

public class Main {
    record Cash(String customer, LocalDate day, BigDecimal amount) {}

    public static void main(String[] a) {
        BigDecimal reportLimit = new BigDecimal("10000");
        List<Cash> tx = List.of(
            new Cash("C1", LocalDate.of(2026, 3, 2), new BigDecimal("9500")),
            new Cash("C1", LocalDate.of(2026, 3, 3), new BigDecimal("9800")),
            new Cash("C1", LocalDate.of(2026, 3, 4), new BigDecimal("9000")),
            new Cash("C2", LocalDate.of(2026, 3, 2), new BigDecimal("12000")),
            new Cash("C3", LocalDate.of(2026, 3, 2), new BigDecimal("9900")),
            new Cash("C3", LocalDate.of(2026, 3, 20), new BigDecimal("9900")));
        // scenario: 3+ cash deposits, each below the limit, inside any 5-day window, totalling 2x the limit or more
        Map<String, List<Cash>> byCustomer = new TreeMap<>();
        for (Cash c : tx) byCustomer.computeIfAbsent(c.customer(), k -> new ArrayList<>()).add(c);
        for (var e : byCustomer.entrySet()) {
            List<Cash> list = e.getValue();
            String verdict = "no alert";
            for (Cash start : list) {
                BigDecimal sum = BigDecimal.ZERO; int n = 0;
                for (Cash c : list) {
                    boolean inWindow = !c.day().isBefore(start.day()) && c.day().isBefore(start.day().plusDays(5));
                    if (inWindow && c.amount().compareTo(reportLimit) < 0) { sum = sum.add(c.amount()); n++; }
                }
                if (n >= 3 && sum.compareTo(reportLimit.multiply(BigDecimal.TWO)) >= 0) verdict = "ALERT " + sum;
            }
            System.out.println(e.getKey() + " " + verdict);
        }
    }
}`, options: ['C1 ALERT 28300\nC2 ALERT 12000\nC3 no alert', 'C1 ALERT 28300\nC2 no alert\nC3 no alert', 'C1 no alert\nC2 no alert\nC3 ALERT 19800', 'C1 ALERT 28300\nC2 no alert\nC3 ALERT 19800'], answer: 1, run: true, expect: 'C1 ALERT 28300\nC2 no alert\nC3 no alert', explain: 'C1: three deposits below 10,000 inside five days, 9,500 + 9,800 + 9,000 = 28,300, which is at least 20,000: alert. C2: one deposit of 12,000 is above the limit, so it is reported by the ordinary cash report and is not structuring. C3: two deposits 18 days apart: neither three deposits nor inside one window. The scenario looks for the pattern of avoiding the limit, not for large amounts.' },
    { kind: 'concept', q: 'Put the three stages of money laundering in order and match the example: cash from drug sales is deposited in small amounts; it is wired through shell companies in several countries; it buys an apartment.', options: ['Layering, placement, integration', 'Placement, layering, integration', 'Integration, layering, placement', 'Placement, integration, layering'], answer: 1, explain: 'Placement puts illicit money into the financial system. Layering moves it around to break the trail. Integration brings it back as apparently legitimate wealth. Controls target each stage differently: cash rules at placement, monitoring at layering, source-of-wealth checks at integration.' },
    { kind: 'concept', q: 'A listed (sanctioned) person holds 30% of a company. Which statement is correct?', options: ['The company is blocked under the OFAC 50 Percent Rule', 'The person is a beneficial owner for AML purposes (above 25%), but the company is not blocked by the 50 Percent Rule', 'Neither threshold is met', 'The company must be reported as a PEP'], answer: 1, explain: '30% passes the usual 25% identification threshold and not the 50% sanctions threshold. The relationship is still high risk: dividends to that owner would be prohibited, and under EU and UK rules control could make the company caught regardless of the percentage.' },
    { kind: 'concept', q: 'What is the difference between source of funds and source of wealth?', options: ['They are the same', 'Source of funds: origin of the money in this transaction or relationship. Source of wealth: how the person built their total wealth', 'Source of funds is for companies, source of wealth for individuals', 'Source of wealth is checked for every customer'], answer: 1, explain: 'Example: funds come from the sale of a property (source of funds); the wealth comes from thirty years of owning a construction firm (source of wealth). Source of wealth is typically required in EDD, for instance for PEPs.' },
    { kind: 'concept', q: 'An invoice shows goods priced at five times the market value. Which typology is this, and in which direction does value move?', options: ['Under-invoicing; value moves to the importer', 'Over-invoicing; value moves to the exporter (seller)', 'Phantom shipment; no value moves', 'Structuring; value moves to the bank'], answer: 1, explain: 'The buyer pays too much, so excess value reaches the seller disguised as a trade payment. Under-invoicing does the reverse: the importer receives goods worth more than it paid and sells them.' },
    { kind: 'concept', q: 'How does sanctions screening differ from AML transaction monitoring?', options: ['They are the same control', 'Sanctions: match against a list, before execution, a true match must be stopped. AML: behaviour patterns, mostly after execution, suspicion is reported', 'Sanctions is only for banks', 'AML stops transactions, sanctions only reports'], answer: 1, explain: 'Sanctions screening is preventive and its result is a prohibition. Transaction monitoring is mostly detective: the payment usually goes through and the output is an investigation and possibly a SAR.' }
  ],
  interview: [
    { q: 'What is money laundering and what are its stages?', a: '<p>Disguising the criminal origin of money so it can be used openly. <b>Placement</b>: getting cash or proceeds into the financial system. <b>Layering</b>: moving it through accounts, companies and countries to break the audit trail. <b>Integration</b>: using it as apparently legitimate funds, such as property or business investment. The crime that produced the money is the <b>predicate offence</b>. Terrorist financing is related but different: the funds may be legitimate and small; the destination is the problem.</p>', lvl: 'core' },
    { q: 'What is FATF and what is the risk-based approach?', a: '<p>The Financial Action Task Force is an intergovernmental body founded in 1989. Its 40 Recommendations are the global AML and counter-terrorist-financing standard, and it evaluates countries and publishes lists of jurisdictions with weak regimes (often called the grey list and the black list). The <b>risk-based approach</b> is its core idea: identify and assess your risks, and apply stronger measures where risk is higher and lighter ones where it is lower, instead of the same checklist for everyone. You must be able to show the assessment and the reasoning.</p>', lvl: 'core' },
    { q: 'Explain KYC, CDD and EDD.', a: '<p><b>KYC</b> is the overall process of knowing the customer. <b>CDD</b> is its legal core: identify and verify the customer, identify beneficial owners and take reasonable steps to verify them, understand purpose and nature of the relationship, and monitor continuously. <b>EDD</b> adds measures for high risk: more information on source of wealth and funds, independent verification, senior management approval, more frequent review, tighter monitoring. Typical EDD triggers are PEPs, high-risk countries, complex ownership and correspondent banking. <b>SDD</b> allows lighter measures for demonstrably low risk.</p>', lvl: 'core' },
    { q: 'What is a beneficial owner and how do you find one through layers?', a: '<p>The natural person who ultimately owns or controls the customer. Ownership: follow each shareholding path down to people, multiply percentages along a path, add across paths, compare with the threshold (commonly 25%). Control: majority voting rights, the right to appoint or remove directors, other dominant influence. If nobody qualifies, the senior managing official is recorded. In practice: collect declared structure, verify with registers and documents, and keep the graph with sources and dates.</p>', fu: 'A owns 51% of X, X owns 51% of Y, Y owns 51% of the customer. What is A’s economic interest, and does A control the customer?', lvl: 'core' },
    { q: 'Why 25% for beneficial ownership and 50% for sanctions?', a: '<p>Different purposes. The AML threshold decides who must be <b>identified and verified</b>, so it is set low to catch significant owners. The sanctions threshold decides when an unlisted entity is <b>treated as the listed person’s property</b>, a much heavier consequence, so it is set at majority ownership (US: 50% or more; EU: 50% or more, or control; UK: more than 50%, or control). A system needs the same ownership graph for both and must not reuse one flag for the other.</p>', lvl: 'core' },
    { q: 'What is a PEP and how is it handled?', a: '<p>A person entrusted with a prominent public function, with their family members and known close associates. They are exposed to bribery and corruption risk. Handling: detect through screening at onboarding and continuously, apply EDD, establish source of wealth and source of funds, obtain senior management approval for the relationship, and monitor more closely. PEP status does not end the day the person leaves office; firms apply a risk-based cooling-off period.</p>', lvl: 'core' },
    { q: 'How does transaction monitoring work?', a: '<p>Transactions are enriched with customer and counterparty data and evaluated by <b>scenarios</b>: rules or models that describe suspicious patterns. Examples: structuring below a reporting limit, rapid movement of funds in and out, activity inconsistent with the stated business, payments to or from high-risk countries, dormant account suddenly active, round amounts, many unrelated payers. Each scenario has thresholds per customer segment. Hits become alerts, alerts are investigated, related alerts are grouped into a case, and the case ends as “explained” or as a SAR. Most runs are batch or near-real-time after execution.</p>', fu: 'How would you tune a scenario that produces 98% false positives without losing true cases?', lvl: 'core' },
    { q: 'What is trade-based money laundering, and what data would detect it?', a: '<p>Moving value through trade transactions: over- or under-invoicing, multiple invoicing of one shipment, phantom shipments, mis-described goods. Detection needs data from outside the payment: unit price versus reference price, HS code versus description, shipment existence (bill of lading, container tracking, vessel schedule), route plausibility, and duplicates across financings. That is why trade finance compliance joins bank data with logistics data.</p>', lvl: 'deep' },
    { q: 'What happens when an investigator decides activity is suspicious?', a: '<p>A SAR (US, UK) or STR is filed with the FIU within the legal deadline. In the US, banks file with FinCEN generally within 30 calendar days of detecting facts that may be a basis for filing. The report describes who, what, when, where and why it is suspicious. The firm must not tip off the customer. Depending on the country it may need consent to continue a transaction. The relationship is re-assessed: keep and monitor, restrict, or exit. The report and its supporting material are retained and access to them is restricted.</p>', lvl: 'core' },
    { q: 'Explain the three lines of defence.', a: '<p><b>First line</b>: the business and operations own the risk and run the controls: onboarding staff, relationship managers, operations. <b>Second line</b>: compliance and risk set policy, advise, monitor and challenge the first line; the money-laundering reporting officer sits here. <b>Third line</b>: internal audit independently tests whether the first two work. For engineers: a screening system is usually operated by the first line under rules set by the second, and its logs are evidence for the third.</p>', lvl: 'core' },
    { q: 'What are the main legal anchors?', a: '<ul><li><b>US</b>: the Bank Secrecy Act (1970) and its amendments including the USA PATRIOT Act; FinCEN as regulator and FIU; currency transaction reports for cash over USD 10,000; the CDD rule on beneficial ownership.</li><li><b>EU</b>: successive anti-money-laundering directives implemented nationally, now being replaced by a single AML Regulation and a new EU authority, AMLA, based in Frankfurt. The regulation is due to apply from mid-2027; check the current timetable.</li><li><b>UK</b>: the Money Laundering Regulations 2017 with the Proceeds of Crime Act 2002; SARs go to the National Crime Agency.</li></ul><p>All implement the FATF Recommendations, so the concepts carry across.</p>', lvl: 'deep' },
    { q: 'How would you design a customer risk-rating service?', a: '<p>Inputs as explicit, versioned factors: customer type, countries (residence, incorporation, activity), industry, products, channel, ownership complexity, PEP and adverse-media flags, behaviour. A scoring model that is transparent: weights and <b>override rules</b> (PEP → at least high). Output: score, rating, the contributing factors, the model version. Recalculate on events (data change, screening hit, monitoring alert) and store every result as history. Derive diligence level and next review date from the rating. Simulate model changes on the whole book before go-live. Keep a manual override with reason and four-eyes approval.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Risk rating with overrides (Java 21)', lang: 'java', code: `import java.time.LocalDate;
import java.util.*;

public record RiskInput(Geo geo, boolean pep, int ownershipLayers, Product product, Channel channel, boolean adverseMedia) {
    public enum Geo { LOW, MEDIUM, HIGH }
    public enum Product { SIMPLE, TRADE_FINANCE, CASH_INTENSIVE }
    public enum Channel { IN_PERSON, REMOTE, VIA_INTERMEDIARY }
}

public enum Rating { LOW, MEDIUM, HIGH }
public enum Diligence { SIMPLIFIED, STANDARD, ENHANCED }

public record RiskResult(int score, Rating rating, Diligence diligence, LocalDate nextReview,
                         List<String> reasons, String modelVersion) {}

public final class RiskModelV3 {
    public static RiskResult rate(RiskInput in, LocalDate today) {
        List<String> why = new ArrayList<>();
        int s = 0;
        s += add(why, "geography " + in.geo(), switch (in.geo()) { case LOW -> 0; case MEDIUM -> 2; case HIGH -> 4; });
        s += add(why, "ownership layers " + in.ownershipLayers(), in.ownershipLayers() >= 4 ? 3 : in.ownershipLayers() >= 2 ? 1 : 0);
        s += add(why, "product " + in.product(), switch (in.product()) { case SIMPLE -> 0; case TRADE_FINANCE -> 2; case CASH_INTENSIVE -> 3; });
        s += add(why, "channel " + in.channel(), switch (in.channel()) { case IN_PERSON -> 0; case REMOTE -> 1; case VIA_INTERMEDIARY -> 2; });
        s += add(why, "adverse media", in.adverseMedia() ? 3 : 0);
        s += add(why, "PEP", in.pep() ? 4 : 0);

        Rating r = s >= 7 ? Rating.HIGH : s >= 3 ? Rating.MEDIUM : Rating.LOW;
        // Overrides: the law, not the arithmetic, decides these.
        if (in.pep() || in.geo() == RiskInput.Geo.HIGH) {
            if (r != Rating.HIGH) why.add("override to HIGH");
            r = Rating.HIGH;
        }
        Diligence d = switch (r) { case LOW -> Diligence.SIMPLIFIED; case MEDIUM -> Diligence.STANDARD; case HIGH -> Diligence.ENHANCED; };
        int years = switch (r) { case LOW -> 5; case MEDIUM -> 3; case HIGH -> 1; };
        return new RiskResult(s, r, d, today.plusYears(years), List.copyOf(why), "v3");
    }
    private static int add(List<String> why, String label, int pts) {
        if (pts > 0) why.add(label + " +" + pts);
        return pts;
    }
}`, note: 'Weights and review cycles are illustrative. The points that matter are: reasons are returned with the score, overrides are explicit, and the model version is part of the result.' },
    { title: 'Ownership graph and effective ownership (Postgres)', lang: 'sql', code: `CREATE TABLE party (
  party_id   bigint PRIMARY KEY,
  kind       text NOT NULL CHECK (kind IN ('PERSON','ENTITY')),
  name       text NOT NULL
);

CREATE TABLE ownership (
  owner_id   bigint NOT NULL REFERENCES party,
  entity_id  bigint NOT NULL REFERENCES party,
  pct        numeric(7,4) NOT NULL CHECK (pct > 0 AND pct <= 100),
  controls   boolean NOT NULL DEFAULT false,     -- board appointment rights etc.
  source     text NOT NULL,                      -- register extract, declaration ...
  as_of      date NOT NULL,
  PRIMARY KEY (owner_id, entity_id, as_of)
);

-- Effective ownership of customer 1000 by every natural person: multiply along paths, add across paths.
WITH RECURSIVE path AS (
  SELECT owner_id, entity_id, pct / 100 AS frac, 1 AS depth
  FROM ownership WHERE entity_id = 1000
  UNION ALL
  SELECT o.owner_id, p.entity_id, p.frac * o.pct / 100, p.depth + 1
  FROM path p JOIN ownership o ON o.entity_id = p.owner_id
  WHERE p.depth < 10                              -- guard against circular holdings
)
SELECT pa.name,
       round(sum(path.frac) * 100, 2) AS effective_pct,
       sum(path.frac) >= 0.25         AS beneficial_owner_25,
       sum(path.frac) >= 0.50         AS relevant_for_50pct_rule
FROM path JOIN party pa ON pa.party_id = path.owner_id
WHERE pa.kind = 'PERSON'
GROUP BY pa.name
ORDER BY effective_pct DESC;`, note: 'The depth guard matters: real ownership data contains loops (cross-holdings). The 50% column is only an indicator: the OFAC rule is evaluated level by level, as shown in Sanctions basics.' },
    { title: 'Structuring scenario (Postgres)', lang: 'sql', code: `-- Three or more cash deposits, each below the reporting limit, within 5 days,
-- together at least twice the limit. One row per customer and window start.
WITH d AS (
  SELECT customer_id, booked_on, amount
  FROM cash_deposit
  WHERE amount < 10000
)
SELECT a.customer_id,
       a.booked_on            AS window_start,
       count(*)               AS deposits,
       sum(b.amount)          AS total
FROM (SELECT DISTINCT customer_id, booked_on FROM d) a
JOIN d b ON b.customer_id = a.customer_id
        AND b.booked_on >= a.booked_on
        AND b.booked_on <  a.booked_on + 5
GROUP BY a.customer_id, a.booked_on
HAVING count(*) >= 3 AND sum(b.amount) >= 20000;`, note: 'Overlapping windows produce several rows for one pattern. Alert generation must deduplicate them into one alert per customer and period.' }
  ]
});
