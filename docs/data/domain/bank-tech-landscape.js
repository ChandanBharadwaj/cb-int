IA.register({
  track: 'domain',
  slug: 'bank-tech-landscape',
  title: 'Bank technology now: what is live & what is hype',
  tagline: 'A dated picture of <b>December 2026</b>. For each technology: which problem it solves, how it works, how far it really is, and <b>who says so</b>. “A central bank measured it” and “a vendor announced it” are different kinds of sentence, and an engineer who can keep them apart is worth listening to.',
  tldr: {
    problem: 'Every conference slide shows agents, tokens and quantum as if all three were in production next door. Meanwhile most money still moves over account ledgers, and the urgent work is dull: address fields, 24x7 operations, certificate inventories, supplier registers. Without status and evidence, teams either chase everything or dismiss everything.',
    model: 'Judge each item on two axes. <b>Maturity</b>: announced, pilot, live in some banks, live at scale. <b>Evidence</b>: measured by an authority, stated by the bank or operator itself, or claimed by vendors, surveys and press. Then ask the only question that matters for a project: <b>which of our problems does it remove, and what is the cheapest thing that would also remove it?</b>',
    hook: 'Read a headline from the end: <b>“… in a controlled environment”, “… plans to”, “… cumulative since launch”</b>. The small words carry the status.',
    facts: [
      { v: '25% / 8%', l: 'share of instant transfers in the number and in the value of credit transfers in euro-area retail payment systems, second half of 2025 (ECB, July 2026)' },
      { v: '80% / 2%', l: 'UK financial firms answering a Bank of England and FCA survey (October 2026) that say they deploy AI agents / that give agents broad autonomy' },
      { v: '18 Jan 2027', l: 'US: the GENIUS Act and the final OCC and FDIC rules for payment stablecoin issuers take effect' }
    ]
  },
  intro: {
    what: 'This page is a map of technologies, not of functions. For the functions see the <a href="bank-functional-map.html">Functional map</a>, for the inside of a core <a href="bank-core-platforms.html">Core platforms</a>, and for how to get from old to new <a href="bank-core-modernisation.html">Modernising the core</a>. Topics with their own page are linked and only placed on the map here: <a href="bank-payments.html">payment rails</a>, <a href="bank-cards-open-banking.html">open banking and fraud</a>, <a href="sanc-payments-crypto.html">crypto and screening</a>, <a href="sanc-ai-model-governance.html">AI model governance</a>. It will age quickly. Each status carries a date, and the last question lists the sources.',
    analogy: { icon: '🧭', title: 'A weather map, not a menu', text: 'A weather map shows what is overhead, what is coming and what is a guess for next week. You do not order from it. You look where you are standing and decide whether you need an umbrella today. A radar of technologies works the same way: rain that is already falling (24x7 payments, new message formats) needs action whatever your taste. The nice cloud on the horizon needs a name and a date to look again.' },
    steps: [
      { t: 'Start with the problem', d: 'Write one sentence without a product name: “customers send money to criminals”, “we cannot say which services fail with this supplier”. If you cannot, stop here.' },
      { t: 'Separate must from may', d: 'Rules with a date come first: instant payments, payee checks, ISO 20022 data, DORA, authentication. Their business case is the licence.' },
      { t: 'Check the status', d: 'Announced, pilot, live in some banks, live at scale. Ask for volumes per month, not for totals since launch.' },
      { t: 'Check who says so', d: 'Regulator or central bank statistics, a bank’s own report, a vendor. All can be useful. They do not prove the same thing.' },
      { t: 'Find the boring alternative', d: 'A database transaction, a queue, a rule or a better form solves many problems for which a new platform is offered.' },
      { t: 'Try small with a limit', d: 'One process, one country, a loss limit, a stop button, and a measure agreed before the start.' },
      { t: 'Look again on a date', d: 'Put the item back on the list with a date and a trigger, for example “when the final rule is published”.' }
    ],
    widget: 'bank-tech-landscape-intro',
    terms: [
      ['ISO 20022', 'A family of structured financial messages. Cross-border payment instructions between banks have used it instead of the old MT format since the end of coexistence in November 2025.'],
      ['tokenised deposit', 'A normal bank deposit recorded on a shared or programmable ledger. Still a claim on that bank.'],
      ['stablecoin', 'A token that promises a fixed value against a currency, backed by reserves. A claim on the issuer, usable without a bank account.'],
      ['wholesale / retail CBDC', 'Central bank money in digital form for banks / for the public.'],
      ['atomic settlement', 'Either all legs of a transaction happen or none.'],
      ['agent', 'A language model in a loop that chooses and calls tools until a task is done.'],
      ['copilot', 'A model that proposes while a person works and decides.'],
      ['passkey', 'A login key pair kept on the user’s device and bound to the website or app, so it cannot be typed into a fake one (FIDO standard).'],
      ['crypto-agility', 'Being able to replace an algorithm by configuration and rollout, without rewriting the application.'],
      ['harvest now, decrypt later', 'Recording encrypted traffic today to open it when a strong quantum computer exists.'],
      ['SBOM', 'Software bill of materials: a list of all components in a piece of software.'],
      ['BaaS', 'Banking as a service: a licensed bank lets other companies offer accounts or cards under their own brand.']
    ]
  },
  visual: {
    title: 'Technology radar, December 2026',
    caption: 'The closer to the centre, the more it is in real use. Click a number, or filter by area, maturity and kind of evidence. Or turn it around: choose a problem in the first field and see which items help, and what to do before buying anything. The position is a judgement from the listed sources, not a measurement.'
  },
  gotchas: [
    { trap: 'Quoting a cumulative number as proof of use', why: '“Over 4 trillion processed” sounds like today. It may be the sum of many years, and the figure comes from the operator itself.', fix: 'Ask for volume per month, number of active institutions, average size and share of the relevant market. Compare with a normal rail. If a figure is self-reported, say so in the same sentence.' },
    { trap: 'Assuming that a deadline on a slide is still the deadline', why: 'The end of unstructured addresses in cross-border payments was planned for November 2026. On 27 August 2026 Swift announced a change and took the payments part out of that release. In December 2026 its roadmap showed a written rule from 20 November 2027 and no date for full removal. The high-risk duties of the EU AI Act moved in July 2026 as well.', fix: 'Store dates with source and “checked on”. Do not stop the work: the data still has to be collected from customers, and the direction has not changed.' },
    { trap: 'Calling every token on a blockchain “stablecoin”', why: 'A tokenised deposit is a claim on a bank and stays in the banking system. A stablecoin is a claim on an issuer’s reserves. A wholesale CBDC is a claim on the central bank. Risk, licence and accounting differ.', fix: 'Ask first: who owes me the money, and what happens if they fail? Then ask on which ledger it is written.' },
    { trap: 'Reading “80% use agents” as “80% let agents decide”', why: 'The same survey found that only 2% give broad autonomy. Most use is internal help, coding and customer text. A definition decides the headline.', fix: 'Quote the pair. For your own design, state per tool: may read, may propose, may act up to a limit, may never.' },
    { trap: 'Treating model output as a control', why: 'A second model that checks the first one can fail on the same input. A prompt that says “never refund more than 20” is a wish.', fix: 'Put limits, approval and duplicate protection into ordinary code outside the model, as in the Python example below.' },
    { trap: 'Waiting for quantum computers before starting', why: 'The long part is not the algorithm. It is finding every certificate, library, partner link, card terminal and hardware module, and replacing them in step with others.', fix: 'Begin with an inventory and with data that must stay secret for a long time. Make TLS termination and key management replaceable. New Java versions already carry the first standard algorithms.' },
    { trap: 'Trusting a partner’s ledger for customer money', why: 'When the US middleware company Synapse went bankrupt in April 2024, the records of the company, the banks and the apps did not agree. The trustee put the gap at 65 to 96 million dollars, and people waited for months for their savings.', fix: 'The bank keeps its own record per end customer, reconciled every day, and can pay out without the partner. A pooled account with one total is not a customer ledger.' },
    { trap: 'Copying a pattern from a company with other constraints', why: 'A bank with 40 engineers does not need the platform of a bank with 40,000. Data mesh, multi-region distributed SQL and an own model gateway all cost permanent staff.', fix: 'Write down the load, the recovery target and the team size first. Choose the smallest design that meets them, with a stated point at which you would change it.' }
  ],
  scenarios: [
    { title: 'The instant rail meets the nightly core', symptom: 'After joining an instant payment scheme, transfers between 01:00 and 03:00 are rejected with “account not available”.', cause: 'The core locks accounts during end-of-day processing. The scheme expects an answer within seconds on every night of the year.', fix: 'A <b>stand-in ledger</b> with the last known available balance and limits accepts or refuses during the window, records each decision and posts to the core afterwards. The risk is limited per customer. The lasting fix is a core without a lock: see <a href="bank-core-modernisation.html">Modernising the core</a>.' },
    { title: 'A chatbot promises a refund', symptom: 'A customer shows a chat in which the bank’s assistant confirms a refund of 480. No case exists. The branch refuses, the customer complains.', cause: 'The model could write free text about money but had no tool to check or to create anything. It produced the sentence that fitted best.', fix: 'Statements about money come only from tool results with an id. Commitments use fixed templates which are filled by code after the action has been booked. Test with angry, unclear and manipulative customers. Log what was shown. The company answers for its assistant, so plan for complaints.' },
    { title: 'Thousands of payments stop on “London UK”', symptom: 'A new validation goes live. 18% of outgoing cross-border payments go to manual repair.', cause: 'Addresses were stored as three free lines for twenty years. The town was in line 2, line 3 or missing, and the country was written as “UK”, “U.K.” or “England”.', fix: 'Clean data at the source: town and two-letter country as separate required fields in the customer file, in templates and in the interface for corporate clients. A model may propose the split, a rule verifies it (is the town known in this country?), and a person sees the doubtful part. Rejecting at the end of the chain is the most expensive place.' },
    { title: 'The certificate nobody knew', symptom: 'A partner bank switches off an old key exchange. Statement delivery to 60 corporate clients stops.', cause: 'The library was inside a scheduler installed in 2014. No inventory listed it. The team had believed that all traffic went through the gateway.', fix: 'Build the crypto inventory from observation, not from questionnaires: scan endpoints, certificates, code and network flows. Record algorithm, key length, owner, partner and how long the data must stay secret. The same list serves expiry alarms today and the post-quantum move later.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A bank screens 1,000,000 payments a day, 300 of them fraudulent. Model A finds 70% and wrongly flags 0.2% of good payments. Model B finds 60% and flags 0.05%. An analyst closes 12 alerts an hour and works 7 hours. The program prints hours and analysts for A and B.', code: `import java.math.*;

public class Main {
    static BigDecimal hours(String detect, String falseRate, int alertsPerHour) {
        BigDecimal fraud = new BigDecimal("300"), good = new BigDecimal("999700");
        BigDecimal caught = fraud.multiply(new BigDecimal(detect));
        BigDecimal wrong = good.multiply(new BigDecimal(falseRate));
        return caught.add(wrong).divide(BigDecimal.valueOf(alertsPerHour), 1, RoundingMode.HALF_UP);
    }
    static BigDecimal people(BigDecimal h) { return h.divide(BigDecimal.valueOf(7), 0, RoundingMode.CEILING); }

    public static void main(String[] a) {
        BigDecimal x = hours("0.70", "0.002", 12), y = hours("0.60", "0.0005", 12);
        System.out.println(x + " " + people(x) + " | " + y + " " + people(y));
    }
}`, options: ['17.5 3 | 15.0 3', '184.1 27 | 56.7 9', '184.1 26 | 56.7 8', '166.6 24 | 41.7 6'], answer: 1, run: true, expect: '184.1 27 | 56.7 9', explain: 'A: 210 + 1,999.4 alerts, 184.1 hours, 27 people. B: 180 + 499.85 alerts, 56.7 hours, 9 people. A finds 30 more frauds a day and costs 18 more analysts plus 1,500 more annoyed customers. Whether that pays depends on the average loss, so “better AI” is a business sum and not a percentage.' },
    { kind: 'predict', q: 'A validator sorts postal addresses. Structured: town and two-letter country, no free lines. Hybrid: town and country in fields plus up to two free lines. What does it print?', code: `import java.util.*;

public class Main {
    enum Verdict { STRUCTURED, HYBRID, UNSTRUCTURED, INVALID }
    record Address(String street, String town, String country, List<String> lines) {}

    static Verdict classify(Address a) {
        boolean town = a.town() != null && !a.town().isBlank();
        boolean country = a.country() != null && a.country().matches("[A-Z]{2}");
        if (a.lines().isEmpty()) return town && country ? Verdict.STRUCTURED : Verdict.INVALID;
        if (!town && a.country() == null) return Verdict.UNSTRUCTURED;
        return town && country && a.lines().size() <= 2 ? Verdict.HYBRID : Verdict.INVALID;
    }
    public static void main(String[] x) {
        System.out.println(classify(new Address("Hauptstrasse", "Bern", "CH", List.of())) + " "
            + classify(new Address(null, "Pune", "IN", List.of("12 MG Road, Camp"))) + " "
            + classify(new Address(null, null, null, List.of("1 High St", "London", "UK"))) + " "
            + classify(new Address(null, "Paris", "France", List.of("3 rue X"))));
    }
}`, options: ['STRUCTURED HYBRID UNSTRUCTURED HYBRID', 'STRUCTURED STRUCTURED UNSTRUCTURED INVALID', 'STRUCTURED HYBRID INVALID INVALID', 'STRUCTURED HYBRID UNSTRUCTURED INVALID'], answer: 3, run: true, expect: 'STRUCTURED HYBRID UNSTRUCTURED INVALID', explain: 'Hybrid is the compromise that old systems can reach: the two fields that screening and routing need most, plus free text for the rest. “France” fails because the field wants the code <code>FR</code>. The third is what twenty years of free text look like, and “UK” would not pass either: the ISO code is <code>GB</code>.' },
    { kind: 'predict', q: 'A shopping agent holds a mandate: at most 50 per payment, 100 per day, two payees, valid for one hour (end exclusive). The bank checks each request. What is printed, and how much was spent?', code: `import java.math.BigDecimal;
import java.time.*;
import java.util.*;

public class Main {
    record Mandate(BigDecimal perPayment, BigDecimal perDay, Set<String> payees, Instant expires) {}
    record Request(String key, String payee, BigDecimal amount, Instant at) {}

    public static void main(String[] a) {
        Instant t = Instant.parse("2026-12-01T10:00:00Z");
        Mandate m = new Mandate(new BigDecimal("50"), new BigDecimal("100"), Set.of("grocer", "rail"), t.plusSeconds(3600));
        List<Request> asks = List.of(new Request("k1", "grocer", new BigDecimal("45"), t),
            new Request("k2", "casino", new BigDecimal("5"), t), new Request("k1", "grocer", new BigDecimal("45"), t),
            new Request("k3", "rail", new BigDecimal("50"), t), new Request("k4", "grocer", new BigDecimal("10"), t),
            new Request("k5", "rail", new BigDecimal("5"), t.plusSeconds(3600)));
        Map<String, String> done = new HashMap<>();
        BigDecimal spent = BigDecimal.ZERO;
        StringJoiner out = new StringJoiner(" ");
        for (Request r : asks) {
            if (done.containsKey(r.key())) { out.add("REPLAY"); continue; }
            String v = !r.at().isBefore(m.expires()) ? "EXPIRED"
                : !m.payees().contains(r.payee()) ? "PAYEE"
                : r.amount().compareTo(m.perPayment()) > 0 ? "LIMIT"
                : spent.add(r.amount()).compareTo(m.perDay()) > 0 ? "DAILY" : "OK";
            if (v.equals("OK")) spent = spent.add(r.amount());
            done.put(r.key(), v);
            out.add(v);
        }
        System.out.println(out + " " + spent);
    }
}`, options: ['OK PAYEE REPLAY OK DAILY EXPIRED 95', 'OK PAYEE OK OK DAILY EXPIRED 140', 'OK PAYEE REPLAY OK OK OK 110', 'OK LIMIT REPLAY OK DAILY OK 100'], answer: 0, run: true, expect: 'OK PAYEE REPLAY OK DAILY EXPIRED 95', explain: 'An agent repeats itself after a timeout, so the key matters as much as the limit. 45 + 50 = 95 were spent and 10 more would pass 100. The published agent-payment protocols differ in names and formats, but all need this core: a signed, limited, expiring permission that the payment side can check without trusting the agent.' },
    { kind: 'predict', q: 'A planning rule for encryption: data recorded until the migration date must stay secret for some years. “EXPOSED” means that it is still secret when a code-breaking machine is assumed. 2035 is an assumption for planning. What is printed for card session data (3 years), a private-banking file (25 years) and a system migrated in 2036?', code: `public class Main {
    static String verdict(int lastOldYear, int secretYears, int migrated, int assumedBreak) {
        if (migrated >= assumedBreak) return "LATE";
        return lastOldYear + secretYears >= assumedBreak ? "EXPOSED" : "OK";
    }
    public static void main(String[] a) {
        int assumed = 2035;                                  // a planning assumption, not a forecast
        System.out.println(verdict(2030, 3, 2031, assumed) + " " + verdict(2030, 25, 2031, assumed)
            + " " + verdict(2035, 1, 2036, assumed));
    }
}`, options: ['OK OK LATE', 'EXPOSED EXPOSED LATE', 'OK EXPOSED LATE', 'OK EXPOSED EXPOSED'], answer: 2, run: true, expect: 'OK EXPOSED LATE', explain: 'The file recorded in 2030 must stay secret until 2055. Finishing the migration in 2031 does not help it, because someone may have stored the traffic before. So the order of work is by <b>life of the secret</b> and not by size of the system. Signatures are different: an old signature cannot be used later to break in, but new forgeries would be possible.' },
    { kind: 'concept', q: 'A bank’s token on a shared ledger represents a customer’s balance at that bank. The bank fails. What does the holder have?', options: ['A claim on the central bank', 'A deposit claim on the failed bank, with whatever deposit protection the law gives that deposit', 'A share of a reserve of government bonds', 'Nothing, tokens are outside the law'], answer: 1, explain: 'That is the point of a <b>tokenised deposit</b>: the legal nature stays. In the US the FDIC’s December 2026 rule is reported to say so expressly, while stablecoin holders do not get insurance passed through from the reserve account. Details depend on the country.' },
    { kind: 'concept', q: 'A press release says: “Europe’s first live end-to-end payment by an AI agent, in a controlled environment.” Where does it belong on the radar?', options: ['Live at scale', 'Live in some banks', 'Pilot', 'Announced only'], answer: 2, explain: 'It is more than an announcement, since real infrastructure was used. “First” and “controlled environment” mean that it proves feasibility and not demand, cost or fraud behaviour. Next questions: how many payments last month, who is liable, and what share was disputed?' },
    { kind: 'concept', q: 'Which design gives a language model the least dangerous way to refund fees?', options: ['A prompt that forbids refunds above 20', 'A second model that reviews the first', 'Full database access with logging', 'A refund tool that checks limit, budget, duplicates and approval in code, and the model can only ask for it'], answer: 3, explain: 'The model may be wrong, confused or manipulated by the customer’s text. The tool is the place where the bank’s rules live, and it treats the model like any other untrusted caller. Logging alone tells you afterwards how much is gone.' },
    { kind: 'scenario', q: 'Management asks for a “blockchain strategy”. The actual complaint is that corporate clients wait two days for transfers between the bank’s own subsidiaries. What is the best answer?', options: ['Join a public blockchain', 'Issue a stablecoin', 'First look at the group’s own ledgers, cut-offs and screening; an internal real-time book transfer may solve it, and a tokenised ledger is one option if several parties and currencies must settle together', 'Nothing can be done before a retail CBDC exists'], answer: 2, explain: 'Inside one group, one shared ledger entry can be enough. Programmable shared ledgers earn their price when <b>independent</b> parties must update records together, at any hour. State the problem first, and the technology becomes a choice among several.' }
  ],
  interview: [
    { q: 'What has really changed in payments technology by the end of 2026?', a: '<p>Three things are facts and not trends:</p><ul><li><b>24x7 is normal.</b> In the euro area banks must receive (since January 2025) and send (since 9 October 2025) instant transfers. ECB figures for the second half of 2025 show 25% of transfers by number and 8% by value. FedNow settled about 5.0 million payments in the second quarter of 2026, worth about 275 billion dollars. India’s UPI handled 24.72 billion in November 2026.</li><li><b>Messages carry structure.</b> The parallel use of MT and ISO 20022 for cross-border payment instructions ended in November 2025.</li><li><b>The name is checked</b> before the money goes, in the euro area and the UK.</li></ul><p>For an engineer this means no batch window, answers within seconds, and data quality at the point of entry.</p>', lvl: 'core' },
    { q: 'ISO 20022 is live. What is still open?', a: 'The content. Many messages are old data in new envelopes. Swift’s own October 2026 statistics showed that nearly half of the debtor addresses in customer payments were still unstructured. The rule that only structured or hybrid addresses are accepted was due in November 2026, then on 27 August 2026 Swift postponed the payments part of that release. The new plan is a written rule from 20 November 2027, at first without technical rejection, and full removal of free text later. My plan stays the same: town and country as fields in the customer file now, hybrid as a bridge, model-assisted parsing with verification. The benefit is fewer false hits in <a href="sanc-screening.html">screening</a> and more automatic matching.', lvl: 'deep' },
    { q: 'Where do open banking and open finance stand?', a: '<b>EU</b>: the PSD3 and PSR package was adopted by Parliament on 15 December 2026 and will apply after a long transition. The wider data-access regulation <b>FIDA</b> (savings, investments, insurance) was still in negotiation in the last documents I found, from 2026. <b>US</b>: the section 1033 rule of 2024 is blocked and being rewritten. Details and design advice are in <a href="bank-cards-open-banking.html">Cards, open banking &amp; fraud</a>. The durable skill is the same everywhere: consent as an entity, sender-bound tokens, and an audit that shows who read what.', lvl: 'core' },
    { q: 'What did Synapse teach about embedded finance?', a: 'Embedded finance works when the bank stays a bank. Synapse sat between banks and consumer apps and kept the records of who owned what. It filed for bankruptcy in April 2024. Pooled accounts at the banks could not be matched to the customers, and the trustee reported a possible gap of 65 to 96 million dollars. Technically the failure is a missing <a href="bank-accounts-ledger.html">reconciliation</a> between sub-ledger and bank account, with daily evidence. US regulators proposed a rule on such records in 2024; I could not confirm a final version. Anyone building BaaS should design the exit first: can the bank pay each customer tomorrow if the partner is gone?', fu: 'Which table proves it? One row per end customer and day in the bank’s own database, whose sum equals the balance of the pooled account at close of business.', lvl: 'deep' },
    { q: 'Tokenised deposits, stablecoins, wholesale settlement tokens: compare.', a: '<ul><li><b>Tokenised deposit</b>: claim on a bank, for customers of banks. Status: live at a few large banks. J.P. Morgan’s Kinexys reports about 7 billion dollars a day on average, by its own statement. Swift opened a shared ledger for tokenised deposits in July 2026 with 17 banks preparing pilots; final settlement still runs through existing systems.</li><li><b>Stablecoin</b>: claim on an issuer. The BIS counts about 320 billion dollars at the end of May 2026 and says that the main use is crypto trading, with payments second. US rules take effect on 18 January 2027; in the EU, MiCA’s transition for service providers ended on 1 July 2026.</li><li><b>Wholesale settlement in central bank money</b>: the Eurosystem’s <b>Pontes</b> links outside ledgers to its settlement system since 21 September 2026. BIS Project <b>Agorá</b> reported in May 2026 on a prototype with seven central banks and more than 40 firms, and is testing with real value.</li></ul><p>Compliance questions are on <a href="sanc-payments-crypto.html">Payment screening &amp; crypto</a>.</p>', lvl: 'deep' },
    { q: 'Is a digital euro coming? And the e-rupee?', a: '<b>Digital euro</b>: Council and Parliament reached a provisional agreement on 10 December 2026. It must still be adopted formally, and then the ECB decides. A pilot is planned for 2027 and a first issue is mentioned for 2029. Banks would distribute it, holdings would be limited, and an offline form is part of the design. <b>e-rupee</b>: running as a pilot in India since 2022. Retail e-rupees in circulation were about ₹772 crore at the end of March 2026, less than a year before. For scale: UPI moves over ₹4,000 crore in an average hour. So: watch it, keep account and wallet models flexible, build nothing on a date.', fu: 'What would a bank have to build? Onboarding, limits across providers, an automatic top-up from the account, disputes, and offline reconciliation.', lvl: 'deep' },
    { q: 'Where is AI in production in banks, by public evidence?', a: '<p>Three levels:</p><ul><li><b>Classic machine learning</b> for fraud, credit, alerts and marketing: long established, measured, and under model risk rules.</li><li><b>Copilots</b> for text, search in policies and code: broad use. American Express told shareholders that about 11,000 engineers use such tools and that coding time fell by more than 30%. That is a company statement, not a study.</li><li><b>Agents</b>: in the 2026 survey by the Bank of England and the FCA (196 firms) 80% say that they deploy them, 2% with broad autonomy. Use is mainly internal help, coding and customer communication.</li></ul><p>So the honest line is: common as an assistant, rare as a decision-maker.</p>', lvl: 'core' },
    { q: 'How do you put an agent on a banking process?', a: 'Pick a frequent, bounded process with a clear end, for example “where is my payment?”. Give it <b>read tools</b> with the rights of the case and a few <b>action tools</b> with rules in code: amount limit, daily budget, duplicate key, approval bound to the exact action. Add states where it must stop, such as a compliance hold, where even the wording could warn a suspect. Store every step so that a reviewer can replay it. Measure solved cases, wrong actions, handovers and complaints against the old process. The code tab shows this in about 100 lines. Model validation and logs are covered in <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>; the general loop is in <a href="../python/agent-loop-tool-use.html">The agent loop</a>.', lvl: 'deep' },
    { q: 'Which rules apply to AI in banks right now?', a: 'US: the model risk guidance of April 2026 (SR 26-2) covers classical models and leaves generative and agentic AI outside its scope, with general risk management still expected. EU: the AI Act’s duties for stand-alone high-risk systems, which include creditworthiness of people, were moved to 2 December 2027. Globally: the FSB published twelve non-binding sound practices on 15 October 2026, with more attention to agents and to reviewing intermediate steps. Next to these, old rules bite first: data protection, consumer law, outsourcing, DORA. More on <a href="sanc-ai-model-governance.html">the governance page</a>.', lvl: 'deep' },
    { q: 'What are agentic payments, and would you build for them now?', a: 'An AI agent buys on behalf of a person. The open issue is proof: did the customer allow <b>this</b> purchase? Card networks and technology companies have published protocols (for example Visa’s Trusted Agent Protocol, Mastercard Agent Pay, Google’s AP2, OpenAI’s ACP). They let a merchant recognise an agent and carry a limited permission. Status: live transactions in some markets and bank test programmes, with no clear winner. The FCA named liability and rule changes as open questions in 2026. I would build the durable part: a mandate object with limits, expiry and revocation, a strong link to the customer’s approval, and a marker on the transaction for disputes. I would keep the protocol at the edge.', lvl: 'deep' },
    { q: 'Cloud, sovereign cloud, confidential computing: what is what?', a: '<b>Public cloud</b> is in use for many bank workloads, and regulators now oversee the largest providers directly because so much depends on them. <b>Sovereign cloud</b> answers another question: who can be forced by which state to hand over data or stop the service? One large US provider opened a separate European cloud in January 2026, and the EU Commission proposed a Cloud and AI Development Act with levels of sovereignty on 3 June 2026. It is a proposal. <b>Confidential computing</b> encrypts data while it is processed, in a protected area of the processor, and proves by attestation which code runs. Useful for key handling and joint analysis between banks. My evidence for its use in banks is vendor material only.', lvl: 'deep' },
    { q: 'Streaming, lakehouse, data products, feature store: what does each solve?', a: '<b>Streaming</b>: facts arrive while they still matter, for example for fraud or limits. <b>Lakehouse</b>: one storage with table transactions for both reports and models, so that data is copied less often. <b>Data product</b>: a dataset with an owner, a contract and a quality promise; mostly organisation and little technology. <b>Feature store</b>: the same calculated value in training and in live scoring. <b>Real-time ledger analytics</b>: balances and flows by the minute from ledger events, for liquidity or an early view of profit. The trap in all of them is lineage: a regulatory number must be traceable to postings, see <a href="bank-regulatory-reporting.html">Reporting</a>. Public evidence is mainly vendor case studies.', lvl: 'core' },
    { q: 'Security: passkeys, zero trust, HSM, supply chain. What matters most?', a: '<ul><li><b>Passkeys</b> end phishing of codes. Several authorities push banks away from one-time codes by text message: the UAE set 31 March 2026 for ending them as the only factor, India’s new rules apply from April 2026. Account recovery becomes the weak point.</li><li><b>Zero trust</b>: each call is authenticated and authorised, also inside the network.</li><li><b>HSM</b>: hardware that uses keys and never gives them out. Established for cards and payments for decades.</li><li><b>Supply chain</b>: signed builds, an SBOM, fixed versions. The EU Cyber Resilience Act has required manufacturers to report exploited vulnerabilities since 11 September 2026, and most duties follow in December 2027.</li></ul><p>None of these stops a customer who is talked into paying. That needs payment controls.</p>', lvl: 'core' },
    { q: 'What is the plan for post-quantum cryptography?', a: '<p>NIST published the first standards in August 2024: ML-KEM for key exchange, ML-DSA and SLH-DSA for signatures. According to several reports, its final transition document of October 2026 deprecates RSA and elliptic curves after 2030 and disallows them after 2035 for US federal standards. The G7 cyber group’s roadmap for finance (January 2026) is not binding and suggests critical systems around 2030 to 2032 and the rest by 2035. The EU roadmap asks for a start by the end of 2026 and high-risk cases by 2030. The UK’s dates are 2028 for discovery and plan, 2031 for priorities, 2035 for all.</p><p>Work now: inventory, long-lived secrets first, hybrid key exchange at the edge, and a contract question to each supplier. Swapping the algorithm in the application is the small part.</p>', lvl: 'deep' },
    { q: 'Which Java and platform versions would you name today?', a: 'Java 25 is the current long-term support release (September 2025). Java 27 came out in September 2026 as a normal release, and Oracle’s roadmap plans 29 as the next LTS for September 2027. Many banks still run 17 or 21, so say what you used. Spring Boot 4.1 was released on 10 June 2026 on Spring Framework 7, with Java 17 as the minimum. PostgreSQL 19 was released on 19 November 2026. Upgrades are resilience work: unsupported versions become audit findings. <b>Platform engineering</b> turns this into a paved road with templates, policies and one-command environments. <b>FinOps</b> puts a price per transaction on it. <b>Distributed SQL</b> is a tool for multi-region writes, not a default.', lvl: 'core' },
    { q: 'How do you talk about new technology in an interview without sounding like a brochure?', a: '<p>Use four sentences: <b>problem, mechanism, status with date, limit</b>. Example: “Payee checks solve misdirected and some scam payments. The payer’s bank asks the payee’s bank whether name and account match, before approval. In the euro area it has been mandatory since October 2025. It does not help when the criminal opened the account in the name he tells you.”</p><ul><li>Say what you built, what you only read, and what you would test.</li><li>Quote numbers with their source and period.</li><li>Offer the boring alternative yourself. It shows judgement.</li><li>If you do not know, say how you would find out: regulator page, statistics, a small test.</li></ul>', fu: '“Would you use agents in our bank?” Yes, for one bounded process with read tools first. Name the metric that would make you stop.', lvl: 'core' },
    { q: 'Where do the statuses and figures on this page come from?', a: '<p>Checked on 27 December 2026 through <b>web-search extracts only</b>. The documents themselves could not be opened from my environment. Confirm the wording before you rely on it. Kinds of evidence are marked.</p><ul><li><b>Payments (authorities, operators)</b>: <a href="https://www.ecb.europa.eu/press/stats/paysec/html/ecb.pis2025h2~23986fb4a6.en.html" target="_blank" rel="noopener">ECB payment statistics, second half of 2025</a>; <a href="https://www.frbservices.org/resources/financial-services/fednow/quarterly-volume-value-stats" target="_blank" rel="noopener">FedNow quarterly statistics, Q2 2026</a>; <a href="https://inc42.com/buzz/upi-transactions-fall-2-9-mom-to-24-72-bn-in-november/" target="_blank" rel="noopener">press on NPCI data, November 2026</a>; <a href="https://www.swift.com/news-events/news/swift-accepts-community-request-extend-structured-address-migration-iso-20022-payment-messages" target="_blank" rel="noopener">Swift on the address deadline, August 2026</a> (the 20 November 2027 date comes from a search extract of its December 2026 roadmap; 12 June 2027 is the date for non-payment messages).</li><li><b>Money</b>: <a href="https://www.bis.org/publ/arpdf/ar2026e3.htm" target="_blank" rel="noopener">BIS Annual Economic Report 2026</a>; <a href="https://www.bis.org/project/agora" target="_blank" rel="noopener">BIS Project Agorá</a>; <a href="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html" target="_blank" rel="noopener">ECB on Pontes, 21 September 2026</a>; <a href="https://www.swift.com/insights/news/swifts-blockchain-based-shared-ledger-progresses-mvp-implementation" target="_blank" rel="noopener">Swift on its shared ledger</a>; <a href="https://finance.yahoo.com/news/jpmorgan-kinexys-expands-digital-payments-130329264.html" target="_blank" rel="noopener">press on Kinexys, own figures</a>; <a href="https://www.sheppard.com/insights/blogs/occ-finalizes-genius-act-rules-for-payment-stablecoin-issuers" target="_blank" rel="noopener">law firm on the OCC rule</a>; <a href="https://www.skadden.com/insights/publications/2026/12/genius-act-updates-for-banks" target="_blank" rel="noopener">law firm on the FDIC rule</a>; <a href="https://www.esma.europa.eu/sites/default/files/2026-06/ESMA75-113276571-1710_Public_Statement_MiCA_transitional_period_ends.pdf" target="_blank" rel="noopener">ESMA on MiCA</a>; <a href="https://www.eunews.it/en/2026/12/10/european-parliament-and-council-reach-agreement-on-the-digital-euro/" target="_blank" rel="noopener">press on the digital euro agreement</a>; <a href="https://www.rbi.org.in/ScriptS/AnnualReportPublications.aspx?Id=1468" target="_blank" rel="noopener">RBI annual report</a> with <a href="https://www.inkl.com/news/retail-central-bank-digital-currency-in-circulation-falls-by-24-in-fy26" target="_blank" rel="noopener">press on the e-rupee</a>.</li><li><b>Open finance and BaaS</b>: <a href="https://data.consilium.europa.eu/doc/document/WK-5041-2026-INIT/en/pdf" target="_blank" rel="noopener">Council paper on FIDA, 2026</a>; <a href="https://www.cravath.com/a/web/iKHb2aYVPq2m4mSXme1jiL/9Cnamj/9890-423-10_22_2024-pacer423-main-document-012731-00001-central-district-of-california.pdf" target="_blank" rel="noopener">Synapse trustee report, October 2024</a>; <a href="https://www.govinfo.gov/content/pkg/FR-2024-10-02/html/2024-22565.htm" target="_blank" rel="noopener">FDIC proposal, 2024</a>.</li><li><b>AI</b>: <a href="https://www.bankofengland.co.uk/report/2026/artificial-intelligence-in-uk-financial-services-2026" target="_blank" rel="noopener">Bank of England and FCA survey 2026</a>; <a href="https://www.fsb.org/2026/10/fsb-finalises-sound-practices-for-the-responsible-adoption-of-artificial-intelligence/" target="_blank" rel="noopener">FSB sound practices</a>; <a href="https://www.federalreserve.gov/supervisionreg/srletters/SR2602.pdf" target="_blank" rel="noopener">SR 26-2</a>; <a href="https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act" target="_blank" rel="noopener">law firm on the AI Act change</a>; <a href="https://www.bankingdive.com/news/american-express-us-bank-ai-engineers/885955/" target="_blank" rel="noopener">press on American Express, own figures</a>; <a href="https://www.forrester.com/blogs/agentic-payments-in-b2c-commerce-where-we-are-now" target="_blank" rel="noopener">analyst on agentic payments</a>; <a href="https://truelayer.com/blog/ecommerce/the-policy-view-on-agentic-payments/" target="_blank" rel="noopener">vendor blog on the FCA’s position</a>.</li><li><b>Security and cloud</b>: <a href="https://home.treasury.gov/system/files/136/G7-CEG-Quantum-Roadmap.pdf" target="_blank" rel="noopener">G7 quantum roadmap</a>; <a href="https://securityboulevard.com/2026/10/nist-finalizes-timeline-to-phase-out-quantum-vulnerable-cryptography/" target="_blank" rel="noopener">press on NIST IR 8547</a>; <a href="https://digital-strategy.ec.europa.eu/en/policies/post-quantum-cryptography" target="_blank" rel="noopener">EU roadmap</a>; <a href="https://www.ncsc.gov.uk/guidance/pqc-migration-timelines" target="_blank" rel="noopener">UK NCSC timelines</a>; <a href="https://digital-strategy.ec.europa.eu/en/policies/cra-reporting" target="_blank" rel="noopener">EU on CRA reporting</a>; <a href="https://www.businesstoday.in/personal-finance/news/story/rbi-phases-out-sms-otp-what-the-new-digital-payment-rules-mean-for-you-527101-2026-04-23" target="_blank" rel="noopener">press on India</a> and <a href="https://www.descope.com/blog/post/cbuae-notice-3057" target="_blank" rel="noopener">vendor blog on the UAE</a> for one-time codes; <a href="https://digital-strategy.ec.europa.eu/en/library/proposal-cloud-and-ai-development-act-cada" target="_blank" rel="noopener">Cloud and AI Development Act proposal</a>; <a href="https://press.aboutamazon.com/2026/1/aws-launches-aws-european-sovereign-cloud-and-announces-expansion-across-europe" target="_blank" rel="noopener">provider on its European cloud</a>.</li><li><b>Engineering</b>: <a href="https://www.oracle.com/java/technologies/java-se-support-roadmap.html" target="_blank" rel="noopener">Oracle Java roadmap</a>; <a href="https://spring.io/blog/2026/06/10/spring-boot-4/" target="_blank" rel="noopener">Spring Boot 4.1</a>; <a href="https://postgresql.org/about/news/postgresql-19-released-3449" target="_blank" rel="noopener">PostgreSQL 19</a>.</li></ul><p>For distributed SQL, FinOps, data platforms and confidential computing I found no authority that measures use in banks. The radar marks them as vendor or practitioner evidence.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'A payment-enquiry agent with limits, approval and audit (Python)', lang: 'python', code: `"""'Where is my payment?' - the model proposes, ordinary code decides what may happen."""
import hashlib, json
from dataclasses import dataclass, field
from decimal import Decimal

AUTO_REFUND, DAILY_REFUND, MAX_STEPS = Decimal("20.00"), Decimal("200.00"), 8

@dataclass
class Bank:                                              # stands for the real services behind the tools
    payments: dict
    refunded_today: Decimal = Decimal("0")
    done: dict = field(default_factory=dict)             # idempotency key -> result

class Audit:
    """Append-only and chained: changing one entry breaks every later hash."""
    def __init__(self): self.rows, self.last = [], "0" * 64
    def add(self, **event):
        body = json.dumps(event, sort_keys=True, default=str)
        self.last = hashlib.sha256((self.last + body).encode()).hexdigest()
        self.rows.append((self.last, body))

def digest(name: str, args: dict) -> str:                # an approval is valid for exactly this action
    return hashlib.sha256(json.dumps([name, args], sort_keys=True).encode()).hexdigest()

class Handover(Exception): pass

def get_status(bank, case, **_):
    p = bank.payments[case["payment_id"]]                # taken from the case, never from the model
    if p["state"] == "COMPLIANCE_HOLD":
        raise Handover("specialist queue")               # no text to the customer: it could warn a suspect
    return {"state": p["state"], "fee": str(p["fee"])}

def refund_fee(bank, case, amount, approved=False):
    amount, key = Decimal(amount), f"fee-refund:{case['payment_id']}"
    if key in bank.done: return bank.done[key]           # a second attempt books nothing
    if not Decimal("0") < amount <= bank.payments[case["payment_id"]]["fee"]:
        return {"refused": "not between 0 and the fee paid"}
    if bank.refunded_today + amount > DAILY_REFUND: return {"refused": "daily budget used up"}
    if amount > AUTO_REFUND and not approved: return {"needs_approval": True}
    bank.refunded_today += amount
    bank.done[key] = {"booked": str(amount), "entry": key}
    return bank.done[key]

def request_recall(bank, case, reason, approved=False):  # touches another bank: always a person
    return {"recall": "sent", "reason": reason} if approved else {"needs_approval": True}

TOOLS = {"get_status": get_status, "refund_fee": refund_fee, "request_recall": request_recall}
PROOF = {"FEE_REFUNDED": ("refund_fee", "booked"), "RECALL_SENT": ("request_recall", "recall"), "IN_PROGRESS": ("get_status", "state")}

def run(case: dict, model, bank: Bank, audit: Audit, approvals: dict[str, str]) -> dict:
    """approvals: digest of an action -> id of the person who approved it (never the case owner)."""
    seen = [{"case": case}]
    for step in range(MAX_STEPS):
        move = model(seen)                               # {"tool", "args"} or {"final": template id}
        audit.add(step=step, move=move)
        if "final" in move:                              # a fixed text, allowed only if a tool result proves it
            tool, field_ = PROOF.get(move["final"], ("", ""))
            facts = [s["result"] for s in seen if s.get("tool") == tool and field_ in s["result"]]
            if facts: return {"status": "closed", "template": move["final"], "facts": facts[-1]}
            seen.append({"error": "nothing booked that proves this text"}); continue
        name, args = move["tool"], move["args"]
        if name not in TOOLS or "approved" in args:      # the model cannot approve itself
            seen.append({"error": "not allowed"}); continue
        who = approvals.get(digest(name, args))
        extra = {"approved": True} if who and who != case["owner"] else {}
        try:
            result = TOOLS[name](bank, case, **args, **extra)
        except Handover as h:
            audit.add(step=step, handover=str(h)); return {"status": "handover", "to": str(h)}
        except (TypeError, ArithmeticError) as e:        # wrong argument names, not a number
            result = {"error": type(e).__name__}
        audit.add(step=step, tool=name, result=result, approver=who)
        if result.get("needs_approval"):
            return {"status": "waiting", "action": name, "args": args, "digest": digest(name, args)}
        seen.append({"tool": name, "result": result})
    return {"status": "handover", "to": "human queue"}   # out of steps is not a reason to guess

def scripted(*moves):                                    # replaces the language model in tests
    todo = iter(moves); return lambda seen: next(todo)

if __name__ == "__main__":
    bank = Bank({"P1": {"state": "DELAYED", "fee": Decimal("35")}, "P2": {"state": "COMPLIANCE_HOLD", "fee": Decimal("5")}})
    look, big = {"tool": "get_status", "args": {}}, {"tool": "refund_fee", "args": {"amount": "35.00"}}
    log, case = Audit(), {"payment_id": "P1", "owner": "agent-desk"}
    first = run(case, scripted(look, big), bank, log, {})
    print(first["status"], first["action"])
    print(run(case, scripted(look, big, {"final": "FEE_REFUNDED"}), bank, log, {first["digest"]: "maria"}))
    print(run({"payment_id": "P2", "owner": "agent-desk"}, scripted(look), bank, log, {}))`, note: 'Output: <code>waiting refund_fee</code>, then the closed case with <code>booked 35.00</code>, then a handover for the payment on hold. Change the amount after the approval and the digest no longer fits. In production the refund, the budget and the audit row are one database transaction, and the approval comes from the workflow system.' },
    { title: 'Suppliers, services and cryptography in one register (Postgres)', lang: 'sql', code: `CREATE TABLE business_service (
  service text PRIMARY KEY, important boolean NOT NULL, tolerance interval       -- longest acceptable disruption
);
CREATE TABLE dependency (
  service text REFERENCES business_service, component text NOT NULL,
  provider text NOT NULL, runs_on text NOT NULL,                                 -- e.g. the cloud BEHIND a software vendor
  substitute text, tested_exit date, PRIMARY KEY (service, component)
);
CREATE TABLE crypto_use (
  component text, purpose text CHECK (purpose IN ('KEY_EXCHANGE','SIGNATURE')), algorithm text NOT NULL,
  secret_years int NOT NULL DEFAULT 0, owner text NOT NULL, seen_on date NOT NULL, -- found by a scan, not by a form
  PRIMARY KEY (component, purpose, algorithm)
);

-- 1. hidden concentration: important services that stop with ONE platform, including indirect use
SELECT d.runs_on, count(DISTINCT d.service) AS services, count(DISTINCT d.provider) AS contracts,
       min(b.tolerance) AS shortest_tolerance,
       count(*) FILTER (WHERE d.substitute IS NULL) AS without_substitute,
       count(*) FILTER (WHERE d.tested_exit IS NULL OR d.tested_exit < CURRENT_DATE - 365) AS exit_not_tested
FROM   dependency d JOIN business_service b USING (service)
WHERE  b.important
GROUP  BY d.runs_on HAVING count(DISTINCT d.service) > 1
ORDER  BY services DESC, shortest_tolerance;

-- 2. order of the post-quantum work: long-lived secrets behind a breakable key exchange come first
SELECT component, algorithm, secret_years, owner,
       CASE WHEN purpose = 'KEY_EXCHANGE' AND secret_years >= 10 THEN 1
            WHEN purpose = 'KEY_EXCHANGE' THEN 2 ELSE 3 END AS wave
FROM   crypto_use
WHERE  algorithm ~ '^(RSA|ECDH|ECDSA|DH|X25519|ED25519)' AND algorithm !~ 'MLKEM|MLDSA'  -- hybrids are done
ORDER  BY wave, secret_years DESC, component;`, note: 'The column <code>runs_on</code> is the one most registers lack: five vendors can be five contracts on the same region. The limits of 10 years and one year are examples.' },
    { title: 'Customer money at a partner: the daily proof (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.*;

record Holding(String endCustomer, BigDecimal balance) {}
sealed interface Proof permits Proven, Broken {}
record Proven(LocalDate day, BigDecimal total, int customers) implements Proof {}
record Broken(LocalDate day, BigDecimal poolMinusOwn, SortedMap<String, BigDecimal> partnerMinusOwn) implements Proof {}

/** The bank's own list of owners is the record. The partner's file is only compared with it. */
final class PooledAccountProof {
    static Proof check(LocalDate day, BigDecimal poolBalance, List<Holding> own, List<Holding> partner) {
        Map<String, BigDecimal> mine = sum(own), theirs = sum(partner);
        BigDecimal total = mine.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        SortedMap<String, BigDecimal> diff = new TreeMap<>();
        Stream.concat(mine.keySet().stream(), theirs.keySet().stream()).distinct().forEach(c -> {
            BigDecimal d = theirs.getOrDefault(c, BigDecimal.ZERO).subtract(mine.getOrDefault(c, BigDecimal.ZERO));
            if (d.signum() != 0) diff.put(c, d);
        });
        BigDecimal pool = poolBalance.subtract(total);
        return pool.signum() == 0 && diff.isEmpty() ? new Proven(day, total, mine.size()) : new Broken(day, pool, diff);
    }
    private static Map<String, BigDecimal> sum(List<Holding> h) {
        return h.stream().collect(Collectors.groupingBy(Holding::endCustomer,
            Collectors.reducing(BigDecimal.ZERO, Holding::balance, BigDecimal::add)));
    }
    /** What happens next is policy, visible in code: a break stops new money, not payouts that are proven. */
    static String action(Proof p) {
        return switch (p) {
            case Proven ok -> "STORE_EVIDENCE";
            case Broken b when b.poolMinusOwn().signum() < 0 -> "STOP_INFLOWS_AND_ESCALATE";   // money is missing
            case Broken b -> "INVESTIGATE_TODAY";
        };
    }
}`, note: 'Two comparisons, because one is not enough: pool against own list shows missing money, own list against partner file shows who would be told a wrong balance. In the Synapse case such a proof did not exist when it was needed.' }
  ]
});
