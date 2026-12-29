IA.register({
  track: 'domain',
  slug: 'sanc-payments-crypto',
  title: 'Payment screening, trade finance & crypto',
  tagline: 'Money leaves a trail in messages, documents and blockchains. Payment screening reads the <b>message</b>, trade finance checks the <b>documents</b>, crypto compliance reads the <b>ledger</b>. The question is the same each time: who is really behind this transfer, and may we take part in it?',
  tldr: {
    problem: 'The name you must find is rarely in the first field. It sits in the “ultimate debtor”, in line three of a free-text remark, in the vessel on an invoice, or two hops back from a wallet. Meanwhile an instant payment must be answered in seconds and a letter of credit runs on strict document rules.',
    model: 'Three steps for every channel. <b>Transparency</b>: is the information about payer and payee complete and meaningful? <b>Screening</b>: compare parties, banks, places, vessels, wallets. <b>Decision</b>: release, hold, ask, reject or block, within the time the channel allows. If the channel leaves no time to hold, the control moves to an earlier point, for example a daily check of all customers.',
    hook: 'No information is itself a finding. A payment from “our client” passes every name screen in the world.',
    facts: [
      { v: '10 seconds', l: 'for a euro instant payment to reach the payee, at any hour. EU rules (Regulation 2024/886) replace per-payment screening against EU lists by checking all customers at least once a day' },
      { v: '5 banking days', l: 'at most, after the day of presentation, for a bank to examine documents under a letter of credit (UCP 600, article 14)' },
      { v: 'end of 2030', l: 'target date for countries to implement the revised FATF Recommendation 16 on payment transparency, agreed in June 2025' }
    ]
  },
  intro: {
    what: 'A payment, a letter of credit and a crypto transfer are three ways to pay across borders. Each carries data about the parties, and each has a gatekeeper that must check it. This page goes deeper than <a href="sanc-screening.html">the screening pipeline</a> (how to compare names) and <a href="bank-payments.html">Payments, clearing &amp; settlement</a> (how money moves). It covers <b>what to read</b>, <b>what is missing</b>, and <b>what you may do in the time you have</b>.',
    analogy: { icon: '✉️', title: 'The post office with four counters', text: 'A clerk must stop letters to banned addressees. Counter one gets envelopes with printed fields: easy. Counter two gets a handwritten note. Counter three gets envelopes that say only “from one of our customers”: the clerk must refuse to guess and send them back. Counter four has a conveyor belt that never stops, so all regular senders are checked every morning instead.' },
    steps: [
      { t: 'Read the right fields', d: 'Not only payer and payee. Also <b>ultimate debtor</b> and <b>ultimate creditor</b> (the real parties when someone pays on behalf of another), all banks in the chain, addresses and countries, purpose, and the free-text remittance information, which may name a ship or a port.' },
      { t: 'Check transparency first', d: 'Mandatory party data must be present and must make sense. “Our client”, “N/A” or a payment company in the payer field without the real payer are red flags. Ask the sending bank, or reject under your policy.' },
      { t: 'Screen structured and free text differently', d: 'Structured fields: compare a name with names, a country code with country codes. Free text: find words that look like parties, places and vessels, and expect many false hits.' },
      { t: 'Decide within the time of the rail', d: 'A correspondent payment can wait in a <b>held</b> state. An instant payment cannot. There the possible outcomes are only “yes” and “no” within seconds.' },
      { t: 'Trade finance: read the documents', d: 'In a letter of credit the bank promises to pay against documents. It screens applicant, beneficiary, banks, vessel, ports, goods and the shipping company, at issuance, at each amendment and at presentation.' },
      { t: 'Crypto: check the wallet and its history', d: 'Screen the customer, the counterparty provider and the wallet address. Trace where the coins came from. The transaction is public, but the owner of the address is not.' },
      { t: 'Send the information along', d: 'The <b>travel rule</b>: originator and beneficiary data must accompany the transfer, for bank payments and for crypto transfers between providers.' },
      { t: 'Act and record', d: 'Release, reject, or block and report. Keep the message as received. The workflow is in <a href="sanc-case-management.html">Alerts, cases &amp; audit</a>.' }
    ],
    widget: 'sanc-payments-crypto-intro',
    terms: [
      ['ultimate debtor / creditor', 'ISO 20022 fields for the party that really owes or receives the money when it is not the account holder.'],
      ['agent', 'In ISO 20022, a bank or other institution in the payment chain. The parties are the customers.'],
      ['wire stripping', 'Removing or changing information in a payment message so that a filter does not see it. It is treated as a serious violation.'],
      ['cover payment', 'The customer message goes directly to the payee’s bank, and a separate bank-to-bank message moves the money. The second must carry the customer details too.'],
      ['nested correspondent', 'A bank that uses your account at a correspondent through another bank, so your correspondent does not see it directly.'],
      ['RFI', 'Request for information. The question a bank sends down the chain before deciding.'],
      ['letter of credit (LC)', 'A bank’s written promise to pay the seller if the seller presents exactly the documents it asks for.'],
      ['complying presentation', 'Documents that match the LC terms, the UCP 600 rules and standard banking practice.'],
      ['guarantee / standby LC', 'A bank’s promise to pay if a party does <b>not</b> perform. Used for bids, advance payments and performance.'],
      ['VASP / CASP', 'Virtual asset service provider (FATF term) or crypto-asset service provider (EU term): exchanges, custodians, brokers.'],
      ['self-hosted wallet', 'A wallet whose keys the user holds. No provider stands behind it.'],
      ['mixer', 'A service or contract that pools coins of many users so that the link between sender and receiver is hard to follow.']
    ]
  },
  visual: {
    title: 'One payment message, read like a filter reads it',
    caption: 'Pick a payment and a rail, then click any field to see what is compared and why. Watch how the same finding leads to a <b>hold</b> on one rail and to a <b>rejection</b> or an earlier control on another. All parties are invented.'
  },
  gotchas: [
    { trap: 'Screening only payer and payee', why: 'Payment companies, group treasuries and card or marketplace operators pay on behalf of others. The account holder is clean. The real party is in the <code>UltmtDbtr</code> or <code>UltmtCdtr</code> field, or only in the remittance text.', fix: 'Extract every party, agent, address and text element with its path. Map the role explicitly. Add a contract duty for “on behalf of” payers to fill the ultimate-party fields, and measure how often they do.' },
    { trap: 'Treating an empty or vague field as a pass', why: 'A name filter compares what is there. It returns “no hit” for “one of our customers”. Past enforcement cases against banks were about messages in which information had been removed so that a filter in another country would not see it.', fix: 'Run a completeness and meaning check before the name match. Missing data has its own outcome: request information, reject, or accept under a documented rule. Never let staff or software edit a message and resend it to get it through. Log every resubmission and compare it with the first version.' },
    { trap: 'Searching country names as substrings', why: '“MIRANDA” contains “IRAN”. A street, a cocktail bar or a family name can equal a country or city. Free-text matching like this floods analysts.', fix: 'Use structured country codes where they exist. In free text, match whole words, use the context, and prefer known patterns such as port plus vessel. Send genuinely ambiguous text to review.' },
    { trap: 'Assuming that all addresses are now structured', why: 'ISO 20022 has fields for street, town and country, but messages may still carry unstructured address lines. Swift had planned to refuse fully unstructured addresses in cross-border payments from November 2026. In August 2026 it postponed the change. Its December 2026 roadmap makes a structured or hybrid address a usage-guideline rule from 20 November 2027; full removal of unstructured addresses still has no date.', fix: 'Support structured, hybrid and unstructured addresses. Track the share of each per sender. Keep the cut-off date as configuration and check the current notice.' },
    { trap: 'Putting an instant payment “on hold”', why: 'Instant schemes have no pending state that outlives the time limit. A held item times out, the money may be in an unclear state, and the customer sees an error.', fix: 'Move the control earlier: keep the customer base screened continuously, screen new payees when they are added, and prepare the exception path. In the EU, check your customers against EU lists at least daily and after each list change, as the instant payments regulation asks. Whatever else you screen must fit into the time budget, and doubt means reject.' },
    { trap: 'Reading the EU instant rule as “no sanctions duty”', why: 'The rule changes the <b>method</b> for EU targeted financial sanctions on instant euro credit transfers. It does not lift the freeze. It does not cover other rails, other regimes’ lists, trade restrictions or fraud checks. The payee’s bank relies on your daily customer check, and you rely on theirs.', fix: 'Write down per rail and per list: who is screened, when, and by whom. Prove the daily run: start, end, list version, number of customers, exceptions.' },
    { trap: 'Believing that the bank checks the goods in a letter of credit', why: 'Under UCP 600 banks deal with documents and not with the goods. A perfect set of papers can cover an empty container. The strict document check finds spelling mistakes and can miss an impossible voyage.', fix: 'Run the compliance checks beside the document check: vessel by IMO number, voyage against real schedule data, price against a reference, duplicates of the same bill of lading, goods against control lists. See <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>.' },
    { trap: 'Relying only on listed wallet addresses', why: 'OFAC has published wallet addresses for some listed persons and says that these listings are not likely to be exhaustive. A listed person creates a new address in a second. Tracing results are also estimates: the answer depends on the method (see the puzzle).', fix: 'Combine exact matching on listed addresses, exposure analysis on the transaction graph with a documented method, customer data, and behaviour. Store the method and the data vendor’s version with each score.' },
    { trap: 'Working with last year’s crypto rules', why: 'Tornado Cash, a mixer on Ethereum, was put on the SDN list in 2022 and <b>removed in March 2025</b> after a court had ruled against the sanctions. In October 2026 FinCEN withdrew its proposed special rule on mixing. Yet a developer of the protocol was convicted on one count in 2025, with a retrial on two other counts set for April 2027 (as reported in August 2026), and mixing remains a risk signal. Meanwhile the EU extended its bans on dealing with Russia-linked crypto providers in 2026.', fix: 'Keep the legal status (listed, delisted, prohibited provider) apart from the risk score. Date both. A delisted service is not blocked, but exposure to it can still need an explanation.' }
  ],
  scenarios: [
    { title: 'The payer is “our client”', symptom: 'A bank in another country sends a USD payment. Ordering customer: “OUR CLIENT”. Your filter shows green. Your correspondent in New York rejects it and asks for a list of similar payments.', cause: 'No transparency check. The sending bank’s system had filled the field with a default text, and nothing measured it.', fix: 'Add a rule for missing and meaningless values, send an RFI, and look back over all payments from this bank. If the sender keeps doing it, the relationship itself is the problem: review the correspondent and restrict it.' },
    { title: 'A nested bank appears', symptom: 'Your correspondent asks about payments from a small bank you have never onboarded. They all came through your customer, Bank Larkfield.', cause: 'Nesting. Bank Larkfield offers its account with you to other banks downstream. You see only Larkfield as the sender. The other bank appears as an extra agent in the message, and nobody looked at new agents.', fix: 'Monitor the set of agents per respondent bank and alert on new ones. Correspondent due diligence must ask who the downstream banks are, what controls they have, and forbid shell banks. Limits and contract terms follow from the answers.' },
    { title: 'Documents comply, but the voyage does not', symptom: 'An LC for 4,000 tonnes of fertiliser. The documents match the credit. A reviewer notices that the ship named on the bill of lading was in dry dock in the stated week.', cause: 'The document check compares papers with papers. Nobody compared papers with the world.', fix: 'Automated checks at presentation: vessel position and history by IMO number, port call against the date, duplicate bill numbers across all credits, price per tonne. A finding goes to compliance and not to the document checker, and the five-banking-day clock keeps running, so the case needs a deadline.' },
    { title: 'Coins arrive from a listed wallet through three hops', symptom: 'An exchange customer deposits 10 coins. The analytics vendor reports 40% exposure to a listed wallet. The customer says he sold a car.', cause: 'The coins passed through other wallets first. On a public ledger the history stays visible, but every hop can be a real change of owner.', fix: 'Restrict the amount while a person reviews, ask for evidence of the sale, and apply the written policy on direct and indirect exposure. If blocked property is found, freeze and report as for any other asset (US: within 10 business days). Do not send the coins back.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three ways to look for embargoed places in four addresses. Only one address is really in Cuba. What is printed?', code: `import java.util.*;

public class Main {
    record Address(String text, String countryCode) {}

    public static void main(String[] a) {
        List<Address> rows = List.of(
            new Address("MIRANDA FOODS LTD, 4 HARBOUR RD, LEEDS", "GB"),
            new Address("12 CUBA STREET, WELLINGTON", "NZ"),
            new Address("WAREHOUSE 7, HAVANA, CUBA", "CU"),
            new Address("88 CANAL WALK, UTRECHT", "NL"));
        Set<String> names = Set.of("IRAN", "CUBA"), codes = Set.of("IR", "CU");
        int substring = 0, token = 0, structured = 0;
        for (Address r : rows) {
            if (names.stream().anyMatch(r.text()::contains)) substring++;
            if (Arrays.stream(r.text().split("[^A-Z0-9]+")).anyMatch(names::contains)) token++;
            if (codes.contains(r.countryCode())) structured++;
        }
        System.out.println("substring=" + substring + " token=" + token + " structured=" + structured);
    }
}`, options: ['substring=3 token=2 structured=1', 'substring=2 token=2 structured=1', 'substring=3 token=1 structured=1', 'substring=1 token=1 structured=1'], answer: 0, run: true, expect: 'substring=3 token=2 structured=1', explain: 'Substring search also hits M<b>IRAN</b>DA and Cuba Street. Whole-word search still hits Cuba Street in Wellington. The structured country code finds only the real one. This is the business case for structured addresses: fewer false alarms without losing the true hit.' },
    { kind: 'predict', q: 'A wallet receives 2, then 4 from a listed wallet, then 4, and sends 5 out. How much of the 5 is “tainted” under three common tracing methods?', code: `import java.math.*;
import java.util.*;

public class Main {
    record In(String source, BigDecimal amount, boolean listed) {}

    public static void main(String[] a) {
        // a wallet receives three transfers in this order, then sends 5
        List<In> in = List.of(new In("shop", new BigDecimal("2"), false),
                              new In("listed wallet", new BigDecimal("4"), true),
                              new In("salary", new BigDecimal("4"), false));
        BigDecimal out = new BigDecimal("5"), total = BigDecimal.ZERO, bad = BigDecimal.ZERO;
        for (In i : in) { total = total.add(i.amount()); if (i.listed()) bad = bad.add(i.amount()); }

        BigDecimal haircut = out.multiply(bad).divide(total, 2, RoundingMode.HALF_UP);   // pro rata
        BigDecimal fifo = BigDecimal.ZERO, left = out;                                    // first in, first out
        for (In i : in) {
            BigDecimal take = i.amount().min(left);
            if (i.listed()) fifo = fifo.add(take);
            left = left.subtract(take);
        }
        BigDecimal poison = bad.signum() > 0 ? out : BigDecimal.ZERO;                     // any touch taints all
        System.out.println("haircut=" + haircut + " fifo=" + fifo + " poison=" + poison);
    }
}`, options: ['haircut=2.00 fifo=3 poison=5', 'haircut=2.00 fifo=4 poison=5', 'haircut=4.00 fifo=3 poison=4', 'haircut=2.00 fifo=2 poison=10'], answer: 0, run: true, expect: 'haircut=2.00 fifo=3 poison=5', explain: 'Pro rata (“haircut”): 40% of the balance is listed, 40% of 5 = 2. First in, first out: 2 clean, then 3 of the listed coins. “Poison”: any contact taints everything, so 5. Same facts, three answers. Always store the method next to the number.' },
    { kind: 'predict', q: 'Documents under a letter of credit are presented on Friday 18 December 2026. 25 and 28 December are bank holidays in this example. What is the last day of the five banking days?', code: `import java.time.*;
import java.util.*;

public class Main {
    static LocalDate lastDay(LocalDate presented, int bankingDays, Set<LocalDate> holidays) {
        LocalDate d = presented;                 // the day of presentation itself does not count
        while (bankingDays > 0) {
            d = d.plusDays(1);
            boolean weekend = d.getDayOfWeek().getValue() >= 6;
            if (!weekend && !holidays.contains(d)) bankingDays--;
        }
        return d;
    }
    public static void main(String[] a) {
        Set<LocalDate> holidays = Set.of(LocalDate.of(2026, 12, 25), LocalDate.of(2026, 12, 28));
        LocalDate last = lastDay(LocalDate.of(2026, 12, 18), 5, holidays);   // presented on a Friday
        System.out.println(last + " " + last.getDayOfWeek());
    }
}`, options: ['2026-12-23 WEDNESDAY', '2026-12-25 FRIDAY', '2026-12-28 MONDAY', '2026-12-29 TUESDAY'], answer: 3, run: true, expect: '2026-12-29 TUESDAY', explain: 'The day of presentation does not count. 21, 22, 23 and 24 December are four days. 25 is a holiday, then the weekend, then the holiday on 28. The fifth banking day is 29 December. The sanctions review has to finish inside this window as well.' },
    { kind: 'concept', q: 'A payment factory pays invoices for 40 group companies from one account. Which ISO 20022 field shows on whose behalf a payment was made?', options: ['InstgAgt (instructing agent)', 'UltmtDbtr (ultimate debtor)', 'DbtrAgt (debtor agent)', 'UETR'], answer: 1, explain: 'The account holder is the debtor. The group company that really owed the money is the ultimate debtor. Without this field the beneficiary’s bank screens only the payment factory.' },
    { kind: 'concept', q: 'A filter in country B will stop a payment because of a name. An employee in country A deletes the name and sends it again. What is this?', options: ['Data correction', 'Wire stripping: hiding information from another party’s control, treated as a serious violation', 'Acceptable if the customer agrees', 'A normal repair'], answer: 1, explain: 'It makes other banks process something they are forbidden to process. Systems should make it impossible: block resubmission of a rejected payment with changed party data unless compliance approves, and keep both versions.' },
    { kind: 'concept', q: 'Which statement about EU instant credit transfers in euro and EU asset-freeze lists is right?', options: ['Each payment must be screened against EU lists in both banks', 'Banks check their own customers against EU lists at least once per calendar day and after list changes, instead of screening each instant payment against them', 'No bank has to check anything', 'Only payments above EUR 10,000 are checked'], answer: 1, explain: 'If every bank keeps its own customers checked daily, both ends of a payment are covered without stopping payments in flight. The rule is limited to EU targeted financial sanctions and to these instant transfers.' },
    { kind: 'concept', q: 'A stablecoin issuer freezes tokens at an address. How is that possible on a public blockchain?', options: ['The issuer edits old blocks', 'The token contract gives the issuer the right to block an address', 'The network votes on it', 'It is impossible'], answer: 1, explain: 'Many stablecoins are contracts with an administrator function that stops transfers from a given address. Coins native to a chain, such as bitcoin, have no such administrator. There a freeze only works at a custodian or exchange that holds the keys.' }
  ],
  interview: [
    { q: 'Which parts of a payment message do you screen?', a: '<p>All parties (debtor, creditor, both ultimate parties, initiating party), all agents including intermediaries, addresses and countries, and free text such as remittance and instructions to agents. Identifiers are compared exactly: BIC, LEI, registration numbers, IMO numbers, wallet addresses. Each hit carries the path of the field, because a hit in the creditor name and a hit in a street name are very different things.</p>', lvl: 'core' },
    { q: 'What did ISO 20022 change for screening?', a: '<p>Data comes in labelled fields instead of a few free-text lines, so you can compare names with names and countries with country codes. That lowers false positives and makes ultimate parties visible. It also creates new work: more elements per message, truncation when a legacy system converts back, and a long period in which structured, hybrid and unstructured addresses exist side by side.</p>', fu: 'How would you measure the benefit? Alerts per thousand payments, split by structured and unstructured source, at the same recall on the test set.', lvl: 'core' },
    { q: 'Explain FATF Recommendation 16 and its 2025 revision.', a: '<p>Recommendation 16 is the global standard on information that must travel with a payment: who sends and who receives. FATF agreed a revision in <b>June 2025</b>. In principle: it covers cross-border payments and value transfers more widely, says more clearly who in the payment chain is responsible for which data, sets a more uniform minimum content for cross-border payments above a small threshold (countries may set one of at most USD/EUR 1,000), and adds checks that help to detect misdirected payments and fraud. FATF consulted on implementation guidance in mid-2026, and the target for countries is the end of 2030. The recommendation is not law itself. Each country implements it, so the exact fields come from local rules.</p>', lvl: 'deep' },
    { q: 'What is the difference between hold, reject, return and block?', a: '<p><b>Hold</b>: a temporary state while you decide. <b>Reject</b>: refuse before settlement. <b>Return</b>: send money back after settlement as a new payment. <b>Block</b> or freeze: keep the property because a sanctioned person has an interest in it. Never return funds that must be blocked. In the data model these are four different transitions with different bookings and different reports.</p>', lvl: 'core' },
    { q: 'How do you screen instant payments?', a: '<p>Shift work out of the critical path. Customers are screened continuously. Payees are screened when created or changed. In the path only a fast lookup remains: exact identifiers and pre-computed results, with a fixed time budget and a defined answer for a timeout. In the EU, for instant euro transfers, the per-payment check against EU lists is replaced by the daily customer check. For US-linked instant systems, OFAC’s 2022 guidance asks for a risk-based approach and encourages exception handling, so that a doubtful payment can be taken out of the instant flow.</p>', fu: 'What if the screening service is down? For an instant rail: reject with a technical reason. For a rail that can wait: queue. Never release unscreened by default.', lvl: 'deep' },
    { q: 'What is correspondent banking risk and what is nesting?', a: '<p>You process payments of another bank’s customers whom you do not know. So you check the bank: ownership, regulator, controls, business, countries. Nesting adds a layer: a third bank uses your customer bank’s account. Risk is hidden twice. Controls are due diligence questions, monitoring of new agents and unusual corridors, complete party data, and the right to restrict the account.</p>', lvl: 'core' },
    { q: 'Walk me through a letter of credit and its compliance checks.', a: '<ol><li>Buyer (applicant) and seller sign a contract and agree on an LC.</li><li>The buyer’s bank <b>issues</b> it: screen applicant, beneficiary, goods, ports, banks.</li><li>The seller’s bank <b>advises</b> and perhaps <b>confirms</b> it, adding its own promise.</li><li>The seller ships and <b>presents</b> invoice, transport document, packing list, certificates.</li><li>Banks <b>examine</b> the documents within five banking days and screen again: now the vessel and the carrier are known.</li><li>Payment, and the buyer gets the documents that release the goods.</li></ol><p>Amendments restart the check, because they often change the port or the party.</p>', lvl: 'core' },
    { q: 'Which red flags would you automate in trade finance?', a: '<p>Vague or changed goods descriptions, price far from a reference, quantity that differs between invoice and bill of lading, the same bill of lading used twice, a vessel that was not at the port, routes without economic sense, a third party who pays, very new companies with large volumes, late amendments of consignee or port. None of them proves anything. Together they set the priority for a person.</p>', lvl: 'core' },
    { q: 'And guarantees?', a: '<p>A demand guarantee or standby LC pays when something goes wrong, on a simple written demand. Compliance looks at the beneficiary, the underlying contract and the country at issuance and again at the claim, which may come years later. Two engineering points: the exposure lives long, so the parties need continuous re-screening, and a claim by a party that has become listed must be frozen and not paid.</p>', lvl: 'deep' },
    { q: 'What is the crypto travel rule?', a: '<p>When a crypto provider sends value for a customer to another provider, originator and beneficiary information must go with it, through a separate secure channel, because the blockchain has no field for it. In the EU this is Regulation 2023/1113, applicable since 30 December 2024. For transfers above EUR 1,000 to or from a <b>self-hosted</b> wallet, the provider must check whether the wallet belongs to its own customer. Practical problems: finding out which provider owns an address, trusting it with personal data, and counterparties in countries that have not implemented the rule.</p>', lvl: 'core' },
    { q: 'What is the state of crypto regulation in the EU and the US?', a: '<p>As of December 2026, in short. <b>EU</b>: MiCA licenses crypto-asset service providers and stablecoin issuers, and the transition period for older providers ended on 1 July 2026. Sanctions packages in 2026 added broad bans on dealing with Russia-linked crypto providers and named services. <b>US</b>: the GENIUS Act of 2025 creates a federal regime for payment stablecoins and takes effect in January 2027. FinCEN and OFAC proposed in April 2026 that issuers run an anti-money-laundering and a sanctions programme and be able to block or freeze. I found no final version of that rule. These points move fast, so check them before you quote them.</p>', lvl: 'deep' },
    { q: 'How is wallet screening different from name screening?', a: '<p>An address is exact, so matching is a lookup and not fuzzy. Ownership is the uncertain part: analytics firms group addresses into clusters by heuristics, and those can be wrong. Exposure is a graph question with a method choice, direct or indirect, by share or by order. And timing differs: an incoming transfer cannot be refused by the receiver, so the control is what you do with the funds after arrival.</p>', lvl: 'deep' },
    { q: 'Where do AI agents fit?', a: '<p>Reading trade documents is a good case. A model extracts parties, goods, vessel and dates with page references. Deterministic code compares them and applies the rules. An agent can draft the RFI and collect vessel history. The documents come from outsiders, so treat text in them as data and never as instructions, and give the agent no release function. See <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through <b>web-search extracts only</b>. The documents could not be opened, so confirm the wording at the source.</p><ul><li>FATF: <a href="https://www.fatf-gafi.org/en/publications/Fatfrecommendations/update-Recommendation-16-payment-transparency-june-2025.html" target="_blank" rel="noopener">update of Recommendation 16, June 2025</a>, <a href="https://www.fatf-gafi.org/content/fatf-gafi/en/publications/Fatfrecommendations/R16-Public-Consultation-June-2026.html" target="_blank" rel="noopener">guidance consultation, June 2026</a>, with <a href="https://www.cgap.org/blog/fatfs-revised-travel-rule-key-changes-for-payment-transparency" target="_blank" rel="noopener">CGAP</a> on the threshold and <a href="https://www.fsa.go.jp/inter/fatf/20250619/20250619.html" target="_blank" rel="noopener">Japan’s FSA</a> on the 2030 target</li><li>Instant payments: <a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB page on the Instant Payments Regulation</a>, <a href="https://www.hfw.com/insights/sepa-and-instant-payments-sanctions-compliance-between-a-rock-and-a-hard-place/" target="_blank" rel="noopener">HFW</a>, and <a href="https://ofac.treasury.gov/media/928316/download" target="_blank" rel="noopener">OFAC guidance for instant payment systems</a> (2022)</li><li>Addresses: <a href="https://www.swift.com/news-events/news/swift-accepts-community-request-extend-structured-address-migration-iso-20022-payment-messages" target="_blank" rel="noopener">Swift, 27 August 2026</a>, and an extract of its <a href="https://www.swift.com/sites/default/files/files/cbpr-phase2_roadmap_detailed_0.pdf" target="_blank" rel="noopener">December 2026 roadmap</a>. The date 12 June 2027 that some articles give is for other, non-payment messages</li><li>Letters of credit: <a href="https://library.iccwbo.org/content/tfb/RULES/tfb-ucp600-rules.htm" target="_blank" rel="noopener">ICC, UCP 600</a></li><li>Crypto: <a href="https://ofac.treasury.gov/faqs/562" target="_blank" rel="noopener">OFAC FAQ 562</a>, <a href="https://www.eba.europa.eu/publications-and-media/press-releases/eba-issues-travel-rule-guidance-tackle-money-laundering-and-terrorist-financing-transfers-funds-and" target="_blank" rel="noopener">EBA travel rule guidelines</a>, <a href="https://www.esma.europa.eu/sites/default/files/2026-04/ESMA75-113276571-1679_Statement_on_the_end_of_transitional_periods_under_MiCA.pdf" target="_blank" rel="noopener">ESMA on the end of the MiCA transition</a>, <a href="https://www.federalregister.gov/documents/2026/10/06/2026-20429/proposal-of-special-measure-regarding-convertible-virtual-currency-mixing-as-a-class-of-transactions" target="_blank" rel="noopener">FinCEN withdrawal of the mixing proposal</a> (October 2026), <a href="https://cointelegraph.com/news/roman-storm-retrial-delayed-april-2027" target="_blank" rel="noopener">Cointelegraph on the Tornado Cash retrial</a>, <a href="https://www.trmlabs.com/resources/blog/eu-adopts-20th-sanctions-package-on-russia----including-a-sweeping-ban-on-all-crypto-asset-transactions-with-russian-and-belarusian-providers" target="_blank" rel="noopener">TRM Labs on the EU’s 20th package</a>, <a href="https://www.govinfo.gov/content/pkg/FR-2026-04-10/html/2026-06963.htm" target="_blank" rel="noopener">FinCEN and OFAC stablecoin proposal</a> (April 2026)</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Findings per field, decision per rail (Java 21)', lang: 'java', code: `import java.util.*;

enum Rail { CORRESPONDENT, EU_INSTANT }
enum Role { DEBTOR, CREDITOR, ULTIMATE_DEBTOR, ULTIMATE_CREDITOR, AGENT, COUNTRY, FREE_TEXT, WALLET }

record Element(Role role, String path, String value) {}

/** What the engine says about one element. A hit names the list entry, so the analyst can see why. */
sealed interface Finding permits Clear, PossibleMatch, MissingData {}
record Clear() implements Finding {}
record PossibleMatch(Element element, String listEntry, double score) implements Finding {}
record MissingData(Element element, String rule) implements Finding {}

enum Action { RELEASE, HOLD, REQUEST_INFORMATION, REJECT_WITHIN_DEADLINE }

final class PaymentDecision {
    static Action decide(Rail rail, List<Finding> findings) {
        boolean hit = findings.stream().anyMatch(PossibleMatch.class::isInstance);
        boolean gap = findings.stream().anyMatch(MissingData.class::isInstance);
        return switch (rail) {
            // time exists: a person looks at it, the money waits, the hold is a real state
            case CORRESPONDENT -> hit ? Action.HOLD : gap ? Action.REQUEST_INFORMATION : Action.RELEASE;
            // no "pending": answer inside the scheme time limit, so doubt means refusal, not waiting
            case EU_INSTANT -> hit || gap ? Action.REJECT_WITHIN_DEADLINE : Action.RELEASE;
        };
    }
}

/** A wallet address is an identifier, not a name: exact comparison after per-chain normalisation. */
record WalletKey(String chain, String address) {
    static WalletKey of(String chain, String raw) {
        String a = raw.trim();
        return new WalletKey(chain, chain.equals("ETH") ? a.toLowerCase(Locale.ROOT) : a);   // Base58 is case-sensitive
    }
}`, note: 'The rail decides what “doubt” means. In the EU instant case the list set behind the findings is not the EU freeze list: customers are checked against that one daily.' },
    { title: 'Transparency check before name matching (Postgres)', lang: 'sql', code: `-- One row per screened element, so a decision can be explained field by field.
CREATE TABLE payment_msg (
  uetr        uuid PRIMARY KEY,               -- same id for the whole life of the payment
  rail        text NOT NULL,                  -- 'CBPR', 'SCT_INST', 'FEDWIRE'
  received_at timestamptz NOT NULL,
  state       text NOT NULL CHECK (state IN ('SCREENING','HELD','RELEASED','REJECTED','BLOCKED'))
);
CREATE TABLE payment_element (
  uetr      uuid NOT NULL REFERENCES payment_msg,
  path      text NOT NULL,                    -- 'Dbtr/Nm', 'UltmtCdtr/Nm', 'RmtInf/Ustrd'
  role      text NOT NULL,                    -- DEBTOR, ULTIMATE_CREDITOR, AGENT, FREE_TEXT
  value     text NOT NULL,
  structured boolean NOT NULL,
  PRIMARY KEY (uetr, path)
);

-- Transparency check before name matching: which mandatory elements are missing or meaningless?
SELECT m.uetr, req.path, coalesce(e.value, '(absent)') AS got
FROM payment_msg m
CROSS JOIN (VALUES ('Dbtr/Nm'), ('DbtrAcct/Id'), ('Dbtr/PstlAdr/Ctry'), ('Cdtr/Nm'), ('CdtrAcct/Id')) req(path)
LEFT JOIN payment_element e ON e.uetr = m.uetr AND e.path = req.path
WHERE m.state = 'SCREENING'
  AND (e.value IS NULL
       OR upper(trim(e.value)) IN ('', 'N/A', 'NONE', 'UNKNOWN', 'OUR CLIENT', 'ONE OF OUR CUSTOMERS'));`, note: 'A payment that passes this query has complete data. It has not been screened yet.' },
    { title: 'Letter of credit: documents against each other (Postgres)', lang: 'sql', code: `CREATE TABLE lc_document (
  lc_no text, doc_type text, doc_no text, applicant text, beneficiary text,
  goods text, qty numeric, amount numeric(18,2), currency char(3), vessel_imo text, bl_date date,
  PRIMARY KEY (lc_no, doc_type, doc_no)
);

-- Cross-check the invoice against the bill of lading under the same letter of credit.
SELECT i.lc_no,
       array_remove(ARRAY[
         CASE WHEN i.qty    IS DISTINCT FROM b.qty   THEN 'quantity differs' END,
         CASE WHEN lower(i.goods) IS DISTINCT FROM lower(b.goods) THEN 'goods description differs' END,
         CASE WHEN dup.n > 1 THEN 'same bill of lading presented under ' || dup.n || ' credits' END
       ], NULL) AS red_flags
FROM lc_document i
JOIN lc_document b ON b.lc_no = i.lc_no AND b.doc_type = 'BL'
CROSS JOIN LATERAL (SELECT count(DISTINCT x.lc_no) AS n FROM lc_document x
                    WHERE x.doc_type = 'BL' AND x.doc_no = b.doc_no) dup
WHERE i.doc_type = 'INVOICE';`, note: 'The duplicate check only works across the whole book. Between banks it needs a shared registry, because the same bill can be financed twice at two banks.' }
  ]
});
