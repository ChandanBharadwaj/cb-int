IA.register({
  track: 'domain',
  slug: 'bank-cards-open-banking',
  title: 'Cards, open banking & payment fraud',
  tagline: 'Three questions behind every retail payment: <b>who promised to pay, who agreed to it, and who loses if it was fraud?</b> Cards answer them with scheme rules and chargebacks. Open banking answers them with consent and tokens. Instant bank transfers had almost no answer for the tricked customer, which is why rules on payee checks and reimbursement arrived.',
  tldr: {
    problem: 'Teams treat cards as “an API that says approved”, consent as “a checkbox”, and fraud as “a score above 0.8”. Then interest is charged on a paid balance, a revoked consent still returns data, or a genuine customer is tricked into sending a perfectly authenticated payment.',
    model: '<b>Issuer</b>: the cardholder’s bank, which lends or debits and carries credit and fraud risk. <b>Acquirer</b>: the merchant’s bank. The <b>scheme</b> sets rules and routes messages. In <b>open banking</b> a licensed third party acts with the customer’s consent through the bank’s API: read accounts (AISP) or start a payment (PISP). Strong authentication proves <i>who</i>, not <i>why</i>.',
    hook: 'Unauthorised fraud: a criminal used your credentials. Authorised push payment (APP) fraud: <b>you</b> made the payment, to a criminal who lied. The controls and the liability are different.',
    facts: [
      { v: '0.2% / 0.3%', l: 'EU caps on interchange for consumer debit and consumer credit cards since December 2015' },
      { v: '£85,000', l: 'maximum mandatory refund per APP fraud claim in the UK, shared 50:50 between sending and receiving firm, since 7 October 2024' },
      { v: '180 days', l: 'EU: how long an account-information service can read an account before the customer must authenticate strongly again (it was 90)' }
    ]
  },
  intro: {
    what: 'This page looks at payments from the <b>bank’s</b> side. The till, tax, tenders and the merchant’s reconciliation are covered in <a href="ret-pos-payments.html">Point of sale &amp; payments</a>, and transfer rails in <a href="bank-payments.html">Payments, clearing &amp; settlement</a>. Here we follow the issuer’s ledger, the money split of one card purchase, the dispute process, the open banking consent, and the fraud controls that sit across all of it.',
    analogy: { icon: '🗝️', title: 'A hotel key card for a guest’s friend', text: 'You want a friend to fetch a book from your hotel room. You do not hand over your passport (your bank password). You go to reception, prove who you are, and ask for a key that opens <b>one</b> door until <b>noon</b>. Reception keeps a list of keys and can cancel any of them. Consent is the request, the token is the key, and revocation is cancelling it.' },
    steps: [
      { t: 'Issue', d: 'The bank opens a card account, sets a limit, prints or tokenises a card number (PAN) and connects it to a scheme such as Visa or Mastercard.' },
      { t: 'Authorise', d: 'A request arrives from the acquirer through the scheme. In a fraction of a second the issuer checks card status, limit, cryptogram and fraud score, answers, and places a <b>hold</b>.' },
      { t: 'Clear and post', d: 'Later the final amount arrives in a clearing file. The issuer matches it to the hold, posts it to the card ledger and releases the hold. Net money moves through the scheme’s settlement.' },
      { t: 'Bill', d: 'Once a month the ledger becomes a <b>statement</b>: balance, minimum payment, due date. Pay in full and purchases are normally interest-free (<b>grace period</b>). Pay less and interest applies.' },
      { t: 'Dispute', d: 'The customer says “not mine” or “not delivered”. The issuer checks, may start a <b>chargeback</b>, and the merchant can answer with evidence.' },
      { t: 'Consent for a third party', d: 'In open banking an app asks for access. The customer is sent to their own bank, authenticates there, sees exactly what is asked and agrees. The app never sees the password.' },
      { t: 'Use tokens', d: 'The app exchanges a one-time code for a short-lived <b>access token</b> tied to that consent. Every call checks token, consent status and scope.' },
      { t: 'Protect the payment', d: 'Payee name check, transaction limits, behaviour score, warnings, holds and, if it still goes wrong, a fraud claim with the other bank.' }
    ],
    widget: 'bank-cards-open-banking-intro',
    terms: [
      ['issuer / acquirer', 'The cardholder’s bank / the merchant’s bank. One bank can be both.'],
      ['interchange', 'The fee the acquirer pays the issuer on each card purchase. The largest part of the merchant’s cost in many markets.'],
      ['ISO 8583', 'The message standard behind most card authorisations. A 4-digit type (0100 request, 0110 response, 0400 reversal) and numbered data fields.'],
      ['grace period', 'Time between statement and due date in which purchases carry no interest if the full balance is paid.'],
      ['chargeback', 'A disputed card payment that the issuer returns to the acquirer under scheme rules.'],
      ['AISP', 'Account information service provider: reads balances and transactions with consent.'],
      ['PISP', 'Payment initiation service provider: starts a transfer from the customer’s account with consent.'],
      ['ASPSP', 'The bank that holds the account (account servicing payment service provider).'],
      ['SCA', 'Strong customer authentication: two independent factors out of knowledge, possession and inherence (something you know, have, are).'],
      ['FAPI', 'A security profile for OAuth 2.0 and OpenID Connect made for financial APIs. FAPI 2.0 became final in February 2025.'],
      ['VoP / CoP', 'Verification of Payee (EU) and Confirmation of Payee (UK): does the account name match the name you typed?'],
      ['mule account', 'An account used to receive and pass on stolen money, sometimes by someone who was recruited.']
    ]
  },
  visual: {
    title: 'Consent and token flow',
    caption: 'Step through the messages between the customer, the app (third party), the bank’s authorisation server and the bank’s API. Switch between reading accounts and starting a payment. Then try the two failure cases: a stolen token and a consent that the customer has withdrawn.'
  },
  gotchas: [
    { trap: 'Matching clearing to authorisation by equal amount', why: 'Tips, fuel, hotels and split shipments make the final amount differ from the hold. Some clearings have no authorisation at all, some authorisations never clear.', fix: 'Match by scheme transaction identifiers first, then by card, merchant and tolerance. Support partial and multiple clearings per hold, and expire old holds by rule.' },
    { trap: 'Assuming interest is charged on the unpaid rest', why: 'On many credit cards, paying 900 of a 1,000 statement loses the grace period. Interest then applies to the daily balance, including the 900 for the days it was outstanding.', fix: 'Implement the contract’s method exactly (average daily balance, transaction date or posting date) and show a worked example in the app. Methods and disclosure rules differ by country.' },
    { trap: 'Treating a consent as a token', why: 'A token lives for minutes. A consent may live for months and can be withdrawn at any time. If the API checks only the token’s signature, access continues after withdrawal.', fix: 'Keep consent as its own entity with a state machine. Bind each token to a consent id, check the consent status on every call and revoke refresh tokens when it ends.' },
    { trap: 'Using plain OAuth as if it were enough', why: 'With a <b>bearer</b> token whoever holds it can use it. Leaked logs or a malicious redirect become an account breach.', fix: 'Follow a profile such as FAPI 2.0: send the request by a back channel first (PAR), use PKCE, use <b>sender-constrained</b> tokens (mutual TLS or DPoP), short lifetimes and exact redirect URIs.' },
    { trap: 'Believing strong authentication stops scams', why: 'In APP fraud the real customer, on the real phone, approves the real payment. SCA passes perfectly.', fix: 'Score the <b>situation</b>: new payee, unusual amount, active call or remote-access tool, victim-like behaviour, receiving-account risk. Add a payee name check, specific warnings, a delay or a call.' },
    { trap: 'Optimising the fraud model on accuracy', why: 'With 200 frauds in 1,000,000 payments a model that never alerts is 99.98% accurate. The useful numbers are money saved, customers disturbed and alerts per analyst.', fix: 'Choose thresholds by cost, per segment. Track detection rate by value, false positives per fraud found and time to decision. Keep a small random sample to measure what the model misses.' },
    { trap: 'Hard-coding fee caps and legal dates', why: 'Interchange caps, reimbursement limits and open banking rules change through courts and regulators, and differ by country, card type and channel.', fix: 'Store them as rows with jurisdiction, product, valid-from and source. Recalculate from data, never from an if-statement.' }
  ],
  scenarios: [
    { title: 'Data keeps flowing after the customer said stop', symptom: 'A customer withdraws consent for a budgeting app in the bank’s app. The next morning the budgeting app still fetches new transactions.', cause: 'The API gateway validated the access token locally by signature. The consent service had marked the consent as revoked, but nobody told the gateway, and the refresh token still worked.', fix: 'On revocation: update consent, revoke refresh tokens, publish an event and invalidate the gateway cache. Use short access-token lifetimes. Add a synthetic test that revokes a consent every hour and expects a refusal within seconds.', fixCode: `// Every account call: a valid token is necessary, an active consent is decisive
Consent c = consents.find(token.consentId()).orElseThrow(Forbidden::new);
if (c.status() != ConsentStatus.AUTHORISED || c.expiresAt().isBefore(clock.instant()))
    throw new Forbidden("consent not active");
if (!c.permissions().contains(Permission.READ_TRANSACTIONS) || !c.accounts().contains(accountId))
    throw new Forbidden("outside consent");`, lang: 'java' },
    { title: 'Customers are billed twice after a timeout', symptom: 'After a network incident some customers see two holds for one purchase, and a few see two posted transactions.', cause: 'The terminal timed out and sent a new authorisation. The <b>reversal</b> of the first arrived late and was rejected as “original not found” because the processor searched only today’s partition.', fix: 'Process reversals idempotently using the original transaction’s identifiers, across days. Park unmatched reversals and retry matching. Expire orphan holds. Reconcile holds against clearing daily.' },
    { title: 'A customer loses 40,000 with every check passed', symptom: 'A customer is called by “the bank’s security team” and moves 40,000 to a “safe account” in three payments. Login, device and SCA were all genuine.', cause: 'Controls looked for stolen credentials. The signals existed but were not joined: a first payment to a new payee, a phone call in progress, savings emptied, and a receiving account opened two weeks earlier.', fix: 'Score the session together with the payment and the receiving account. Show a warning that names this exact scam, hold high-risk first payments and give staff a script. Contact the receiving bank at once: speed decides how much can be frozen. Case steps are close to <a href="sanc-case-management.html">alerts &amp; cases</a>.' },
    { title: 'Chargeback lost because of a missed deadline', symptom: 'The bank refunds customers for 300 valid disputes but recovers nothing from the merchants.', cause: 'Cases waited in a shared mailbox. The time limit depends on scheme, reason and transaction type, and the tool used one fixed number.', fix: 'Model reason codes with their deadline and evidence as versioned data. Calculate the due date at case creation, sort the queue by it and escalate early. Automate evidence collection for the common reasons.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A card statement shows 1,000 of purchases. The customer pays 900 on day 21 of a 30-day cycle and has lost the grace period. Interest is 24% a year on the average daily balance. How much interest is charged, and how much would it be on only the unpaid 100?', code: `import java.math.*;

public class Main {
    static BigDecimal interest(BigDecimal balance) {
        return balance.multiply(new BigDecimal("0.24")).multiply(BigDecimal.valueOf(30))
            .divide(BigDecimal.valueOf(365), 2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        int sum = 0;
        for (int day = 1; day <= 30; day++) sum += day <= 20 ? 1000 : 100;
        BigDecimal average = BigDecimal.valueOf(sum).divide(BigDecimal.valueOf(30), 2, RoundingMode.HALF_UP);
        System.out.println(average + " " + interest(average) + " " + interest(new BigDecimal("100")));
    }
}`, options: ['100.00 1.97 1.97', '550.00 10.85 1.97', '1000.00 19.73 1.97', '700.00 13.81 1.97'], answer: 3, run: true, expect: '700.00 13.81 1.97', explain: '(20 × 1,000 + 10 × 100) / 30 = 700. Interest is 700 × 24% × 30 / 365 = <b>13.81</b>, seven times what most people expect from “I only owe 100”. This is one of the most common complaints in card operations.' },
    { kind: 'predict', q: 'A fraud model sees 1,000,000 payments, of which 200 are fraud. It catches 70% of fraud and wrongly flags 0.1% of good payments. How many alerts are there and what share is real fraud?', code: `import java.math.*;

public class Main {
    public static void main(String[] a) {
        long payments = 1_000_000, fraud = 200;
        long caught = fraud * 70 / 100;
        long falseAlerts = BigDecimal.valueOf(payments - fraud).movePointLeft(3)
            .setScale(0, RoundingMode.HALF_UP).longValue();
        long alerts = caught + falseAlerts;
        BigDecimal precision = BigDecimal.valueOf(caught * 100)
            .divide(BigDecimal.valueOf(alerts), 1, RoundingMode.HALF_UP);
        System.out.println(alerts + " " + precision + "%");
    }
}`, options: ['140 100.0%', '1140 12.3%', '1200 70.0%', '1000 14.0%'], answer: 1, run: true, expect: '1140 12.3%', explain: '140 real + 1,000 false = <b>1,140</b> alerts, and only about one in eight is fraud. A “99.9% good” model still annoys seven honest customers per fraud caught. So the action should scale with risk: warning, step-up, hold, block.' },
    { kind: 'predict', q: 'A payee check compares the typed name with the account name after removing case, accents, punctuation and titles. What is printed for the three attempts?', code: `import java.text.Normalizer;
import java.util.*;

public class Main {
    static Set<String> tokens(String s) {
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\\\p{M}", "")
            .toLowerCase(Locale.ROOT).replaceAll("[^a-z ]", " ");
        Set<String> t = new TreeSet<>(List.of(n.trim().split(" +")));
        t.removeAll(Set.of("mr", "mrs", "ms", "dr"));
        return t;
    }
    static String check(String typed, String account) {
        Set<String> a = tokens(typed), b = tokens(account);
        if (a.equals(b)) return "MATCH";
        Set<String> common = new TreeSet<>(a);
        common.retainAll(b);
        return common.size() * 2 >= Math.max(a.size(), b.size()) ? "CLOSE" : "NO_MATCH";
    }
    public static void main(String[] a) {
        String account = "Zoé Müller";
        System.out.println(check("MULLER, Mrs Zoe", account) + " "
            + check("Z. Muller", account) + " " + check("Safe Account Ltd", account));
    }
}`, options: ['MATCH CLOSE NO_MATCH', 'CLOSE CLOSE NO_MATCH', 'MATCH NO_MATCH NO_MATCH', 'MATCH MATCH NO_MATCH'], answer: 0, run: true, expect: 'MATCH CLOSE NO_MATCH', explain: 'Order, accents and titles do not matter for the first. The second shares one of two words: <b>close match</b>, so the payer is shown a hint. The third is a clear warning. Real rules need more care (Müller may also be typed Mueller), similar to <a href="sanc-screening.html">name screening</a>.' },
    { kind: 'concept', q: 'What does the <b>issuer</b> earn on a 100.00 consumer credit card purchase within the EU caps, before its own costs?', options: ['The whole merchant fee', 'Up to 3.00', 'Up to 0.30', 'Nothing, only the scheme earns'], answer: 2, explain: 'Interchange for consumer credit cards is capped at 0.3%. The merchant pays more than that in total: interchange + scheme fees + the acquirer’s margin.' },
    { kind: 'concept', q: 'An app has a valid, unexpired access token. The customer withdrew the consent one minute ago. What must the bank’s API do?', options: ['Refuse, because the consent is no longer active', 'Serve the request until the token expires', 'Ask the app for the customer’s password', 'Return old data'], answer: 0, explain: 'The token proves a grant that existed. The consent decides whether it is still valid. Check it on each call or push revocations to the gateway immediately.' },
    { kind: 'scenario', q: 'A customer disputes a purchase as “item never arrived”. The merchant answers with a signed delivery proof. What is this step called?', options: ['Reversal', 'Settlement', 'Authorisation', 'Representment'], answer: 3, explain: 'The merchant’s side presents the payment again with evidence: <b>representment</b>. The issuer can accept it or go on to pre-arbitration and, finally, arbitration by the scheme, where the loser pays extra fees.' },
    { kind: 'concept', q: 'EU strong authentication for an online payment requires “dynamic linking”. What does that mean?', options: ['The code changes every 30 seconds', 'The authentication code is tied to this amount and this payee, and becomes invalid if either changes', 'The customer must click a link', 'The payment is linked to an earlier one'], answer: 1, explain: 'It stops an attacker who changes payee or amount after approval. The customer must also be shown both values when approving.' },
    { kind: 'concept', q: 'Which signal is most useful against APP fraud and useless against stolen-card fraud?', options: ['The customer is on a phone call while adding a new payee and emptying a savings account', 'A wrong CVV', 'A card used in two countries within an hour', 'A failed cryptogram'], answer: 0, explain: 'The victim is genuine, so credentials and device look right. Behaviour and context reveal coaching by a criminal. The age and activity of the <b>receiving</b> account is another strong signal.' }
  ],
  interview: [
    { q: 'Issuer, acquirer, scheme, processor: who does what?', a: 'The <b>issuer</b> has the cardholder: account, limit, authorisation decision, statement, disputes, credit risk. The <b>acquirer</b> has the merchant: onboarding, accepting transactions, paying the merchant, and the risk that a merchant fails while refunds are owed. The <b>scheme</b> owns brand, rules, routing and settlement. A <b>processor</b> runs the technology for one of them.', fu: 'Which risk does an acquirer carry with an airline? Tickets are paid months ahead. If the airline fails, chargebacks come to the acquirer, so it holds reserves.', lvl: 'core' },
    { q: 'Explain interchange economics.', a: 'Take a 100.00 consumer credit purchase in the EU. Interchange to the issuer: at most 0.30. Scheme fees: say 0.05. Acquirer margin: say 0.25. The merchant receives 99.40. Interchange pays for the interest-free period, fraud losses, processing and rewards. Lower caps mean fewer rewards and more focus on interest and fees. In the US there is a cap for debit cards of large issuers: 21 cents plus 0.05% (plus 1 cent for fraud prevention). A US appeals court upheld a ruling against that rule on 26 October 2026. On 10 December the Federal Reserve asked the full court to rehear the case. The cap stays in place meanwhile, so check its current status.', lvl: 'deep' },
    { q: 'How do you read an ISO 8583 message?', a: 'The <b>message type</b> says version, class, function and origin: 0100 authorisation request, 0110 response, 0200 financial request, 0400 reversal request. A <b>bitmap</b> says which of the numbered fields are present. Useful ones: 2 card number, 4 amount, 11 trace number, 37 retrieval reference, 38 approval code, 39 response code (00 approved, 51 insufficient funds). Each network has its own dialect, so parsers are driven by configuration.', fu: 'Single or dual message? Single: one message authorises and settles (typical for ATM and PIN debit). Dual: authorisation now, clearing later.', lvl: 'deep' },
    { q: 'How would you design a card ledger?', a: 'Two layers. <b>Authorisations</b> reduce available credit and are not accounting entries. <b>Postings</b> are double-entry and permanent: purchase, payment, fee, interest, refund, chargeback. Balances are split by type because rates and payment allocation differ (purchase, cash advance, instalment plan). A statement is an immutable snapshot with its own id; later corrections appear on the next statement. Basics in <a href="bank-accounts-ledger.html">Accounts &amp; ledgers</a>.', lvl: 'deep' },
    { q: 'How do revolving interest and the grace period work?', a: 'Pay the full statement balance by the due date and purchases carry no interest. Pay less and the balance <b>revolves</b>: interest runs on the daily balance, and new purchases usually lose the grace period too until the balance is cleared. Cash advances normally earn interest from day one. Example: 1,000 for 20 days and 100 for 10 days at 24% gives 13.81, not 1.97.', lvl: 'core' },
    { q: 'What are the stages of a card dispute?', a: 'Customer claim → issuer review, often with provisional credit → chargeback with a reason code → the merchant accepts or sends representment with evidence → pre-arbitration → arbitration by the scheme. Each stage has a deadline and a cost. Typical reason groups: fraud, authorisation error, processing error, consumer dispute. Technically it is a long-running state machine with timers, documents and money movements that must each be reversible.', lvl: 'core' },
    { q: 'What is open banking? Who are AISP, PISP and ASPSP?', a: 'A legal or market framework that lets customers share account data or start payments through licensed third parties, by API and without sharing passwords. In the EU and UK this came with PSD2. The bank is the ASPSP, a data reader is an AISP, a payment starter is a PISP. Uses: budgeting, faster loan decisions, account-to-account checkout. In India the <b>Account Aggregator</b> framework separates the consent manager from data provider and data user: see <a href="cmp-banking.html">India &amp; peers</a>.', lvl: 'core' },
    { q: 'Walk me through the consent and token flow.', a: '(1) The app registers a consent request with the bank: permissions, accounts, expiry. (2) It sends the customer to the bank with a reference. (3) The customer authenticates with SCA and approves. (4) The bank redirects back with a one-time code. (5) The app exchanges code + PKCE proof over an authenticated channel for a short access token and maybe a refresh token. (6) Each API call presents the token and proves possession of the key. (7) The API checks token, consent status, scope and account. (8) The customer can withdraw on either side.', fu: 'What differs for payments? The consent is for one payment with fixed amount and payee, and it is <b>consumed</b> once.', lvl: 'deep' },
    { q: 'What does FAPI add to OAuth 2.0?', a: 'OAuth leaves many choices open. FAPI closes them for high-risk APIs. FAPI 2.0 asks for pushed authorisation requests (the parameters travel server to server and not through the browser), PKCE, strong client authentication by key instead of shared secret, and sender-constrained tokens by mutual TLS or DPoP. It comes with a formal attacker model and certification tests. An extra <b>message signing</b> profile adds non-repudiation.', lvl: 'deep' },
    { q: 'What is SCA, and which exemptions exist in the EU?', a: 'Two independent factors from knowledge, possession and inherence, plus dynamic linking for remote payments. Exemptions let low-risk payments pass: contactless up to 50 euros with counters, remote payments up to 30 euros with counters, trusted payees, recurring payments of the same amount, and <b>transaction risk analysis</b> up to 100, 250 or 500 euros depending on the provider’s fraud rate. Whoever uses the exemption normally takes more of the liability. The issuer can always insist on SCA.', lvl: 'deep' },
    { q: 'What is the current state of PSD3, the PSR and US section 1033?', a: '<b>EU</b>: Parliament adopted the PSD3 directive and the Payment Services Regulation (PSR) on 15 December 2026. I found no publication in the Official Journal yet. The rules apply 21 months after entry into force, so late 2028 or early 2029, and some payee-verification and liability parts later. Until then PSD2 applies. <b>US</b>: the 2024 CFPB rule under section 1033 was blocked by a federal court in Kentucky in October 2025 while the agency rewrites it, with fees and who may act for the consumer among the open questions. A new proposal went to the White House budget office for review in August 2026; I found no published text. The market runs on bilateral agreements and the FDX standard meanwhile.', fu: 'So how do you build? Consent, scopes and tokens as jurisdiction-neutral core; dates, permissions and liability as configuration.', lvl: 'deep' },
    { q: 'Who pays when a customer is tricked into sending money?', a: 'It depends on the country. In the <b>UK</b>, since 7 October 2024, victims of APP fraud over Faster Payments and CHAPS must be refunded, normally within five business days, up to £85,000 per claim. Sending and receiving firms share the cost equally. Firms may deduct an excess of up to £100, except for vulnerable customers. Fraud by the customer and gross negligence are excluded. An independent review published in July 2026 found lower losses since the start; the regulator planned a consultation on changes, which I could not find yet. In the <b>EU</b> the newly adopted PSR adds fraud-liability rules, with bank-impersonation scams as a main target; read the final text for the exact conditions. In the <b>US</b>, legal protection focuses on unauthorised transfers.', lvl: 'deep' },
    { q: 'What is payee verification and how would you build it?', a: 'Before the customer confirms, the payer’s bank asks the payee’s bank whether name and account belong together. The answer is match, close match, no match or not possible. In the euro area this has been required for euro credit transfers since 9 October 2025, free for the payer; other EU countries follow by 9 July 2027. The UK’s Confirmation of Payee is older. Design points: a strict time budget, privacy (return the real name only for a close match), business trading names, and storing the answer and what the customer did with it, because it matters for liability.', lvl: 'deep' },
    { q: 'How would you design real-time fraud scoring, and where do AI agents fit?', a: 'An event stream feeds features (payee age, amount against history, device, session behaviour). A low-latency service reads precomputed features, applies hard rules, then the model, and returns an <b>action</b>: allow, warn, step up, hold, block. Log all inputs for replay. Labels arrive late and are biased by your own blocks, so keep a control sample. An LLM agent fits after the decision: summarising a held case, drafting questions for the customer, linking mule accounts. It should not release or block money alone. An example with limits and approval is on <a href="bank-tech-landscape.html">Bank technology now</a>. See <a href="sanc-kyc-aml.html">AML monitoring</a> for the slower cousin of this pipeline.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Checked by web search in December 2026. I read search extracts, not the full legal texts. <ul><li><a href="https://finreg.aoshearman.com/european-parliament-adopts-payment-services-package" target="_blank" rel="noopener">A&amp;O Shearman</a> and <a href="https://www.stibbe.com/publications-and-insights/what-changes-now-that-the-european-parliament-has-adopted-psd3-and-the" target="_blank" rel="noopener">Stibbe</a> on PSD3 and the PSR (December 2026)</li><li><a href="https://bankingjournal.aba.com/2025/11/kentucky-federal-court-enjoins-cfpb-from-enforcing-current-1033-final-rule/" target="_blank" rel="noopener">ABA Banking Journal on section 1033</a> (November 2025) and <a href="https://www.consumerfinancemonitor.com/2026/08/06/cfpb-sends-new-section-1033-open-banking-proposal-to-oira-for-review/" target="_blank" rel="noopener">Consumer Finance Monitor on the new proposal</a> (August 2026)</li><li><a href="https://www.venable.com/insights/publications/2026/11/eighth-circuit-vacates-federal-reserves-debit-card" target="_blank" rel="noopener">Venable on the US debit interchange ruling</a> (November 2026) and <a href="https://www.consumerfinancemonitor.com/2026/12/24/federal-reserve-seeks-en-banc-rehearing-of-eighth-circuit-decision-invalidating-debit-card-interchange-fee-cap/" target="_blank" rel="noopener">Consumer Finance Monitor on the rehearing request</a> (24 December 2026)</li><li><a href="https://psr.org.uk/media/e30pwlly/ps24-7-app-scams-maximum-level-of-reimbursement-policy-statement-oct-2024.pdf" target="_blank" rel="noopener">UK PSR, PS24/7 on the reimbursement limit</a> (October 2024) and <a href="https://www.psr.org.uk/news-and-updates/latest-news/news/payment-fraud-falls-by-73m-following-psr-reimbursement-scheme/" target="_blank" rel="noopener">the 2026 review</a></li><li><a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB on the Instant Payments Regulation</a>: payee verification dates</li><li><a href="https://www.legislation.gov.uk/eur/2015/751/chapter/II/adopted" target="_blank" rel="noopener">Regulation (EU) 2015/751</a>: interchange caps; <a href="https://eur-lex.europa.eu/eli/reg/2022/2360" target="_blank" rel="noopener">Regulation (EU) 2022/2360</a>: 180 days</li><li><a href="https://openid.net/specs/fapi-security-profile-2_0-final.html" target="_blank" rel="noopener">FAPI 2.0 Security Profile</a> (February 2025)</li></ul> Scheme dispute deadlines are not quoted because the rulebooks change. Fees and fraud rates in examples are invented unless a cap is named.', lvl: 'core' }
  ],
  code: [
    { title: 'Consent state machine (Java)', lang: 'java', code: `import java.time.*;
import java.util.*;

enum Permission { READ_BALANCES, READ_TRANSACTIONS, INITIATE_PAYMENT }
enum ConsentStatus {
    AWAITING_AUTHORISATION, AUTHORISED, CONSUMED, REVOKED, REJECTED, EXPIRED;
    private static final Map<ConsentStatus, Set<ConsentStatus>> NEXT = Map.of(
        AWAITING_AUTHORISATION, Set.of(AUTHORISED, REJECTED, EXPIRED),
        AUTHORISED, Set.of(CONSUMED, REVOKED, EXPIRED));
    boolean canBecome(ConsentStatus s) { return NEXT.getOrDefault(this, Set.of()).contains(s); }
}

record Consent(UUID id, String customerId, String thirdPartyId, Set<Permission> permissions,
               Set<String> accounts, Instant expiresAt, Instant lastStrongAuth, ConsentStatus status) {

    Consent to(ConsentStatus next) {
        if (!status.canBecome(next)) throw new IllegalStateException(status + " -> " + next);
        return new Consent(id, customerId, thirdPartyId, permissions, accounts, expiresAt, lastStrongAuth, next);
    }
    boolean allows(Permission p, String account, String callerId, Instant now, Duration reauthAfter) {
        return status == ConsentStatus.AUTHORISED
            && thirdPartyId.equals(callerId)               // the token must belong to this third party
            && permissions.contains(p) && accounts.contains(account)
            && now.isBefore(expiresAt)
            && now.isBefore(lastStrongAuth.plus(reauthAfter));   // 180 days in the EU rule: configuration
    }
}`, note: 'A payment consent moves AUTHORISED → CONSUMED in the same transaction that creates the payment. That is the idempotency guard against a double submit.' },
    { title: 'Match clearing to holds (Postgres)', lang: 'sql', code: `CREATE TABLE card_auth (
  auth_id bigint PRIMARY KEY, card_id bigint NOT NULL, scheme_txn_id text UNIQUE, merchant_id text NOT NULL,
  amount numeric(18,2) NOT NULL, cleared numeric(18,2) NOT NULL DEFAULT 0, currency char(3) NOT NULL,
  authorised_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN','CLEARED','REVERSED','EXPIRED'))
);
CREATE TABLE card_clearing (
  file_id text, line_no int, card_id bigint NOT NULL, scheme_txn_id text, merchant_id text NOT NULL,
  amount numeric(18,2) NOT NULL, currency char(3) NOT NULL, purchase_date date NOT NULL, matched_auth bigint,
  PRIMARY KEY (file_id, line_no)                      -- loading the same file twice adds nothing
);

-- 1. exact scheme reference   2. otherwise the closest open hold at the same merchant within 20%
UPDATE card_clearing c
SET    matched_auth = (
  SELECT a.auth_id FROM card_auth a
  WHERE  a.card_id = c.card_id AND a.currency = c.currency
  AND   (a.scheme_txn_id = c.scheme_txn_id
         OR (c.scheme_txn_id IS NULL AND a.merchant_id = c.merchant_id AND a.status = 'OPEN'
             AND abs(a.amount - c.amount) <= a.amount * 0.20
             AND a.authorised_at::date BETWEEN c.purchase_date - 7 AND c.purchase_date + 1))
  ORDER  BY (a.scheme_txn_id = c.scheme_txn_id) DESC NULLS LAST, abs(a.amount - c.amount)
  LIMIT  1)
WHERE  c.file_id = :file AND c.matched_auth IS NULL;`, note: 'An unmatched clearing is still posted, because the money has already been claimed, and it goes to a review queue. The 20% tolerance is an example: restaurants and fuel stations have their own rules.' },
    { title: 'Fraud decision with cost (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

enum Action { ALLOW, WARN, HOLD_FOR_CALL, BLOCK }
record PaymentRisk(BigDecimal amount, BigDecimal fraudProbability, boolean newPayee, boolean onCall,
                   String payeeCheck, int payeeAccountAgeDays) {}
record FraudDecision(Action action, List<String> reasons, String modelVersion) {}

final class ScamPolicy {
    static FraudDecision decide(PaymentRisk r, String modelVersion) {
        // hard rule: a pattern typical for "safe account" scams
        if (r.newPayee() && r.onCall() && r.payeeAccountAgeDays() < 30)
            return new FraudDecision(Action.HOLD_FOR_CALL, List.of("NEW_PAYEE", "ACTIVE_CALL", "YOUNG_PAYEE_ACCOUNT"), modelVersion);
        BigDecimal expectedLoss = r.amount().multiply(r.fraudProbability());
        if (expectedLoss.compareTo(new BigDecimal("500")) >= 0)
            return new FraudDecision(Action.HOLD_FOR_CALL, List.of("EXPECTED_LOSS"), modelVersion);
        if (expectedLoss.compareTo(new BigDecimal("20")) >= 0 || "NO_MATCH".equals(r.payeeCheck()))
            return new FraudDecision(Action.WARN, List.of("NO_MATCH".equals(r.payeeCheck()) ? "NAME_MISMATCH" : "MEDIUM_RISK"), modelVersion);
        return new FraudDecision(Action.ALLOW, List.of(), modelVersion);
    }
}`, note: '10,000 with a 6% fraud probability has an expected loss of 600: worth a phone call. 50 with the same 6% is 3: not worth one. The limits are examples. If fraud screening has no answer in time, choose the fallback deliberately per amount band.' }
  ]
});
