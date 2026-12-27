IA.register({
  track: 'domain',
  slug: 'tel-devices-credit-fraud',
  title: 'Devices, credit, fraud & regulation',
  tagline: 'An operator hands a stranger a 1,000 phone for nothing down and trusts them to pay over <b>24 or 36 months</b>. That one fact explains the credit check, the fraud teams, the trade-in rules and the bill credits that stop when a line is cancelled. And because the phone number has become a <b>key to people’s bank accounts</b>, regulators care who is allowed to move it.',
  tldr: {
    problem: 'Device offers look like marketing, but they are loans, promotions and inventory movements with precise rules. Fraudsters exploit every gap: fake identities to obtain phones, takeovers of real accounts, SIM swaps to intercept bank codes. Engineers who see only “an order with a device” miss the financial and legal obligations riding on it.',
    model: 'Three separate objects sit behind “a phone on a plan”. An <b>equipment instalment plan</b> is an interest-free loan: price minus down payment, divided by the term; the remaining balance falls due if the line is cancelled. A <b>promotion or trade-in credit</b> is a schedule of monthly bill credits that is <em>conditional</em> on the line staying active and eligible. The <b>service plan</b> is what the operator actually earns from. Credit class decides how much the operator will lend. Fraud controls and regulation guard the points where identity matters: opening an account, changing a SIM, porting a number, disclosing records.',
    hook: 'For any device deal ask: what does the customer <b>owe</b> (loan balance), what are they <b>promised</b> (remaining credits), and what happens to each if they <b>leave at month N</b>? For any account change ask: how did we <b>know it was the customer</b>?',
    facts: [
      { v: '0% × 24 or 36', l: 'the common shape of a US equipment instalment plan: no interest, 24 or 36 equal monthly instalments, remaining balance due if service is cancelled' },
      { v: 'Nov 2023', l: 'the FCC adopted rules requiring wireless providers to securely authenticate customers before a SIM change or port-out and to notify them; check current compliance dates' },
      { v: '30 June 2021', l: 'deadline for large US voice providers to implement STIR/SHAKEN caller-ID authentication in the IP parts of their networks' }
    ]
  },
  intro: {
    what: 'Handsets are expensive and customers expect to pay monthly. Operators once hid the cost in two-year service contracts with subsidised phones. Since the mid-2010s the US market has used <b>equipment instalment plans</b>: the phone is sold at full price on an interest-free loan, shown as its own line on the bill, and promotions are paid as monthly credits. Selling on credit to millions of people requires credit decisions, fraud prevention and compliance with rules on credit reporting, customer data and number security.',
    analogy: { icon: '🚗', title: 'A car dealer with a loyalty rebate', text: 'You drive away in a car on a 0% loan. Separately, the dealer promises a monthly rebate for as long as you keep servicing the car with them. Stop servicing and the rebate stops, but the loan does not. Your old car was taken in part-exchange, and its value arrives as that monthly rebate rather than as cash. And before any of it the dealer checked your credit, because a thief with a stolen identity would love the same deal.' },
    steps: [
      { t: 'Identity and credit', d: 'The applicant’s identity is verified and a credit decision is made using a credit bureau report and the operator’s own history. The result is a <b>credit class</b> that sets deposit, down payment, number of lines and total financed amount. See <a href="sanc-kyc-aml.html">KYC &amp; AML</a> for the identity-verification mindset.' },
      { t: 'Device sale', d: 'The device is sold from store or warehouse stock; its IMEI is recorded against the order. Sales tax on the full price is usually due at the point of sale. See <a href="ret-pos-payments.html">Point of sale &amp; payments</a> and <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.' },
      { t: 'Instalment plan', d: 'A loan is created: financed amount = price − down payment, split into equal monthly instalments at 0%. It is tied to a line and billed with the service.' },
      { t: 'Promotion and trade-in', d: 'If the offer includes a discount or a trade-in, a <b>credit schedule</b> is created: a monthly bill credit for the term, conditional on the line and plan. The old device is shipped back, graded, and the credit confirmed or reduced. See <a href="ret-pricing-promotions.html">Pricing, promotions &amp; sales compensation</a>.' },
      { t: 'Life of the loan', d: 'Each bill shows instalment n of N and the matching credit. The customer can pay off early, upgrade (settling or trading in), or cancel, at which point the remaining balance falls due and remaining credits are forfeited.' },
      { t: 'Protection throughout', d: 'Fraud scoring at order time, strong authentication before SIM changes and port-outs, blocklisting of stolen devices, and audit of every disclosure of customer data.' }
    ],
    widget: 'tel-devices-credit-fraud-intro',
    terms: [
      ['EIP', 'Equipment instalment plan: an interest-free device loan repaid monthly on the phone bill.'],
      ['credit class', 'The operator’s internal risk tier for an account. Drives deposit, down payment and limits.'],
      ['bill credit', 'A recurring negative line on the bill that delivers a promotion or trade-in value over time.'],
      ['trade-in', 'Giving the old device to the operator for a value that depends on model and assessed condition.'],
      ['subscription fraud', 'Opening an account with a false or stolen identity to obtain devices or service with no intention to pay.'],
      ['SIM swap fraud', 'Tricking or bribing the operator into moving a victim’s number to the fraudster’s SIM to intercept calls and codes.'],
      ['CPNI', 'Customer proprietary network information: call records, services used and billing data that US law requires carriers to protect.'],
      ['STIR/SHAKEN', 'A framework in which the originating provider cryptographically signs caller ID so receiving networks can detect spoofing.']
    ]
  },
  visual: {
    title: 'Instalment plan and trade-in: what happens if the line is cancelled?',
    caption: 'Set the device price, credit class (which sets the down payment), term and trade-in credit. The bar shows the months of the loan. Drag “cancel at month” to see what the customer has paid, what falls due at once, and how much of the trade-in credit is lost. The loan and the credit are two separate schedules: cancelling ends the credits but not the debt.'
  },
  gotchas: [
    { trap: 'Storing a “free phone” as a price of zero', why: 'The device was sold at full price on an instalment plan and the promotion is a separate, conditional stream of bill credits. If the system stores price 0, it cannot compute what is owed on cancellation, cannot stop the credits when eligibility ends, and reports revenue wrongly.', fix: 'Two schedules linked to the line: the loan (amount, term, paid, balance) and the promotion (monthly credit, months remaining, conditions). Each has its own lifecycle and its own events.' },
    { trap: 'Dividing and rounding every month', why: '800 ÷ 24 = 33.333… Billing 33.33 for 24 months collects 799.92. Eight cents per loan across millions of loans is a real ledger difference, and the customer’s final balance never reaches zero.', fix: 'Compute the standard instalment once, rounded down to the cent, and put the remainder in the last (or first) instalment: 23 × 33.33 + 33.41 = 800.00. Always derive the balance as financed amount minus the sum of billed instalments.' },
    { trap: 'Quoting a trade-in value as if it were final', why: 'The quote assumes the model and condition the customer declared. The device is graded on receipt. A cracked screen, an activation lock that was not removed, or a different model reduces the value, sometimes to zero, weeks after the sale.', fix: 'Model trade-in as a state machine: quoted → shipped or handed in → received → assessed → credited or adjusted. Start credits provisionally or after assessment by policy, tell the customer the outcome, and reconcile received devices against quotes.' },
    { trap: 'Sending the security code to the number being changed', why: 'If a fraudster has already redirected the number, or is in the middle of doing so, a one-time code sent by text to that number goes to the fraudster. The check confirms nothing.', fix: 'For SIM change and port-out, authenticate through something the attacker does not control: an account PIN, the operator’s app on a previously trusted device, a code to a pre-registered alternative contact, or verified ID in a store. Notify the customer on other channels immediately.' },
    { trap: 'Treating every employee or dealer action as trusted', why: 'Many SIM swap and subscription frauds involve insiders or compromised agent credentials. An agent who can change any SIM with no customer authentication is the weakest link.', fix: 'Agents cannot proceed unless the system records a successful customer authentication. Limit and monitor high-risk actions per agent and per store (velocity), require a second approval for overrides, and keep an immutable audit trail.' },
    { trap: 'Logging or exposing customer records freely', why: 'Call detail records, location and account data are CPNI. Disclosing them to someone who merely knows a name and a number is a regulatory violation, and location data can physically endanger people.', fix: 'Authenticate before disclosure, mask by default in tools and logs, restrict bulk access, record every access with a reason, and have a breach-notification process. Treat location as the most sensitive class.' },
    { trap: 'Hard-coding regulatory rules', why: 'Rules differ by country and change with dates: authentication requirements, notice periods, consent rules for marketing texts, unlock periods. Code with constants needs a release for every change and is wrong on the day the rule changes.', fix: 'Keep rules in tables keyed by jurisdiction and effective date. Outside the US the regulators and laws differ entirely: see <a href="cmp-telecom.html">the telecom comparison page</a>.' }
  ],
  scenarios: [
    { title: 'A burst of new accounts from one address', symptom: 'Over a weekend, 40 new accounts are opened online, each ordering two top-end phones shipped to pick-up points in one postcode. All pass the credit check. None makes the first payment.', cause: 'Subscription fraud with stolen and synthetic identities. Each application looked fine alone. The connections between them (same device fingerprint, same delivery area, similar email patterns) were not evaluated.', fix: 'Add <b>velocity rules</b> and link analysis: applications per device, per address, per payment card and per IP in a time window. Step up to document verification or in-store pick-up with ID when a rule fires. Blocklist the shipped IMEIs so the devices lose resale value. Feed confirmed fraud back into the scoring model.' },
    { title: 'SIM swap followed by a drained bank account', symptom: 'A customer loses service on a Friday evening. By Saturday their bank account is empty. The line shows an eSIM download requested through the call centre.', cause: 'A caller with the customer’s name, address and last four digits of an identity number persuaded an agent to move the number to a new eSIM. The bank sent its one-time codes by text to the number.', fix: 'Require strong authentication that the agent cannot bypass. Send an immediate notification to the old device and email, with a delay or easy reversal for the change. Offer an account lock that blocks SIM changes and port-outs until the customer removes it. Expose “SIM changed recently” to banks through a SIM swap API so they can distrust the number for a while.' },
    { title: 'Customers billed for a device after trading in', symptom: 'Hundreds of customers complain that the promised trade-in credit never appeared, so they are paying the full instalment.', cause: 'Devices were received at the warehouse but the “received” scan event failed to match because the IMEI on the return label was typed by hand and differed from the quoted IMEI. Unmatched receipts sat in an exception queue nobody owned.', fix: 'Capture IMEIs by scan with Luhn validation at quote time and print them on the return label as a barcode. Give the exception queue an owner and an ageing report. Backdate credits. This is a reverse-logistics reconciliation: quoted trade-ins versus devices received. See <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a>.' },
    { title: 'International revenue share fraud overnight', symptom: 'Between 01:00 and 05:00 a handful of new lines place thousands of minutes of calls to a small set of high-cost international numbers. The operator owes the terminating carriers a large sum.', cause: 'Fraudulently obtained SIMs were used to pump traffic to numbers from which the fraudster receives a share of the termination revenue. Postpaid usage is rated after the fact, so nothing stopped it in real time.', fix: 'Real-time usage monitoring with thresholds per line and per destination range, automatic barring of international calls when a new line shows the pattern, default international blocks for new low-tenure accounts, and near-real-time roaming data for the same fraud abroad. See usage flows in <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'An 800 phone is financed with no down payment over 24 months. The instalment is rounded down to the cent and the last one absorbs the remainder. The customer cancels after 10 instalments. Print the regular instalment, the final instalment, and the balance due on cancellation.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal financed = new BigDecimal("800.00");
        int term = 24, paidCount = 10;
        BigDecimal regular = financed.divide(BigDecimal.valueOf(term), 2, RoundingMode.DOWN);
        BigDecimal last = financed.subtract(regular.multiply(BigDecimal.valueOf(term - 1)));
        BigDecimal paid = regular.multiply(BigDecimal.valueOf(paidCount));
        BigDecimal balance = financed.subtract(paid);
        System.out.println(regular + " " + last + " " + balance);
    }
}`, options: ['33.33 33.33 466.62', '33.33 33.41 466.70', '33.34 33.18 466.60', '33.33 33.41 333.30'], answer: 1, run: true, expect: '33.33 33.41 466.70', explain: '23 × 33.33 = 766.59, so the last instalment is 33.41 and the total is exactly 800.00. After 10 instalments 333.30 is paid and 466.70 falls due on the final bill. The balance is derived from the financed amount, never from “remaining months × instalment”, which would give 466.62.' },
    { kind: 'predict', q: 'A 960 phone is financed over 24 months. A trade-in is worth 480, paid as 24 monthly bill credits. The customer cancels after month 10. Print the net monthly cost while active, the credits received, the credits forfeited, and the loan balance due.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        int term = 24, months = 10;
        BigDecimal instalment = new BigDecimal("960.00").divide(BigDecimal.valueOf(term), 2, RoundingMode.DOWN);
        BigDecimal credit = new BigDecimal("480.00").divide(BigDecimal.valueOf(term), 2, RoundingMode.DOWN);
        BigDecimal received = credit.multiply(BigDecimal.valueOf(months));
        BigDecimal forfeited = new BigDecimal("480.00").subtract(received);
        BigDecimal due = new BigDecimal("960.00").subtract(instalment.multiply(BigDecimal.valueOf(months)));
        System.out.println(instalment.subtract(credit) + " " + received + " " + forfeited + " " + due);
    }
}`, options: ['20.00 200.00 280.00 560.00', '20.00 200.00 280.00 280.00', '40.00 480.00 0.00 560.00', '20.00 200.00 0.00 360.00'], answer: 0, run: true, expect: '20.00 200.00 280.00 560.00', explain: 'While active the customer pays 40 − 20 = 20 a month. On cancellation the loan balance of 14 × 40 = 560 is due in full, but the remaining 14 × 20 = 280 of trade-in credit is not paid. The old phone ends up having been worth 200, not 480. This is the retention mechanism in a device offer.' },
    { kind: 'predict', q: 'A fraud rule flags an application when more than 3 accounts were opened at the same delivery address in the previous 24 hours, counting the new one. Times are hours. Which applications are flagged?', code: `import java.util.*;

public class Main {
    record App(String address, int hour) {}

    public static void main(String[] a) {
        List<App> apps = List.of(
            new App("A", 1), new App("A", 2), new App("B", 3), new App("A", 5),
            new App("A", 20), new App("A", 30), new App("B", 40));
        Map<String, Deque<Integer>> recent = new HashMap<>();
        List<String> flagged = new ArrayList<>();
        for (App x : apps) {
            Deque<Integer> q = recent.computeIfAbsent(x.address(), k -> new ArrayDeque<>());
            while (!q.isEmpty() && q.peekFirst() <= x.hour() - 24) q.pollFirst();   // slide the window
            q.addLast(x.hour());
            if (q.size() > 3) flagged.add(x.address() + "@" + x.hour());
        }
        System.out.println(flagged);
    }
}`, options: ['[]', '[A@20]', '[A@20, A@30]', '[A@5, A@20, A@30]'], answer: 1, run: true, expect: '[A@20]', explain: 'At hour 20 address A has applications at 1, 2, 5 and 20 inside the window: four, so it is flagged. At hour 30 the window starts after hour 6, leaving only 20 and 30. A sliding window per key is the basic shape of a velocity rule; in production the keys also include device, card, email domain and IP.' },
    { kind: 'concept', q: 'Why is the phone number an attractive target for criminals?', options: ['Numbers can be sold for a lot of money', 'Banks and online services send one-time codes and password resets to it, so controlling the number can unlock other accounts', 'It reveals the customer’s address', 'It gives free calls'], answer: 1, explain: 'The number has become an authentication factor. Whoever receives its texts and calls can often reset passwords and approve payments. That is why SIM swap and port-out are protected operations and why regulators set authentication rules for them.' },
    { kind: 'concept', q: 'An operator refuses device financing and asks for a deposit because of a credit report. Under the US Fair Credit Reporting Act, what must it do?', options: ['Nothing', 'Give an adverse action notice naming the credit bureau used and the applicant’s right to obtain and dispute the report', 'Report the customer to the FCC', 'Offer a prepaid plan free of charge'], answer: 1, explain: 'When a decision that is unfavourable to a consumer is based on a consumer report, the user of the report must tell the consumer and say where the report came from. Systems must therefore record which bureau and which factors drove each decision.' },
    { kind: 'concept', q: 'What does STIR/SHAKEN do?', options: ['Blocks all international calls', 'Lets the originating provider sign the call with an attestation of whether the caller is entitled to the number, so the terminating network can detect spoofed caller ID', 'Encrypts the content of calls', 'Charges robocallers a fee'], answer: 1, explain: 'It authenticates caller ID in SIP signalling using digital certificates. It does not block calls by itself; it gives the terminating provider and analytics engines a trust signal (full, partial or gateway attestation) used for labelling and blocking.' },
    { kind: 'concept', q: 'A stolen phone’s IMEI is on the shared blocklist. What can the thief still do with it?', options: ['Use it normally on another operator in the same country', 'Little on networks that check the list: it is refused service; it may still work on Wi-Fi or in countries whose operators do not use the list', 'Unlock it with a new SIM', 'Port its number'], answer: 1, explain: 'Blocklisting attaches to the device, not the SIM. Operators that query the GSMA device database refuse the IMEI. The line itself is protected separately by suspending the SIM.' },
    { kind: 'concept', q: 'A company wants to send appointment reminders by text from a normal ten-digit US number. What applies?', options: ['Nothing, texts are unregulated', 'Consent from recipients under the TCPA, and registration of the brand and campaign for application-to-person messaging on 10-digit long codes', 'Only an FCC licence', 'Only the recipient’s operator must be told'], answer: 1, explain: 'Consent is the legal part. 10DLC registration is an industry requirement enforced by operators: unregistered application-to-person traffic is blocked or surcharged. Both exist to limit spam and fraud.' }
  ],
  interview: [
    { q: 'How does an equipment instalment plan work? Give numbers.', a: 'The phone is sold at full retail price on an interest-free loan. Example: price 960, credit class requires no down payment, 24 months: <b>40 a month</b>. A weaker credit class might require 240 down, financing 720 at <b>30 a month</b>. Sales tax on the full price is normally paid up front. The instalment appears on the bill next to service. The customer may pay off early. If the line is cancelled, the remaining balance is due on the final bill: after 10 months, 14 × 40 = <b>560</b>.', lvl: 'core' },
    { q: 'What is the difference between the old subsidy model and instalment plans?', a: 'Under subsidy the customer paid a low up-front price and signed a two-year service contract at a price that silently included the device, with an early-termination fee. Under instalment plans the device and the service are priced separately and transparently; the lock-in comes from the outstanding loan and from promotional credits that stop on cancellation. For systems this replaced contract terms and termination fees with loan schedules and credit schedules.', lvl: 'core' },
    { q: 'How does a trade-in promotion work end to end?', a: '<ol><li>Quote: model and declared condition give a value; a promotion may raise it if the customer takes a qualifying plan.</li><li>The new device is sold on a full-price instalment plan.</li><li>The old device is handed in or shipped within a deadline.</li><li>It is received, matched by IMEI, graded, and checked for activation lock and blocklist status.</li><li>The value is confirmed or adjusted, and paid as monthly bill credits over the term.</li><li>Credits continue only while the line stays active on a qualifying plan.</li></ol>Worked: 480 over 24 months is 20 a month; cancel at month 10 and 280 is forfeited.', fu: 'Where does it go wrong? Unmatched receipts, grade disputes, plan changes that silently end eligibility.', lvl: 'core' },
    { q: 'What happens at a credit check and what does the result control?', a: 'The operator verifies identity, then requests a consumer report from a credit bureau and combines it with its own data (existing tenure, payment history). The result is a credit class, not just yes or no. It controls: whether a deposit is needed, the down payment percentage on devices, the maximum financed amount, the number of lines, and sometimes which plans are offered. A <b>hard inquiry</b> can affect the applicant’s credit score and is typical for new postpaid financing; a <b>soft inquiry</b> does not and is used for pre-qualification. Unfavourable outcomes based on the report require an adverse action notice (US FCRA).', lvl: 'core' },
    { q: 'What are the main fraud types in a mobile operator?', a: '<ul><li><b>Subscription / identity fraud</b>: accounts opened with stolen or synthetic identities to obtain devices.</li><li><b>Account takeover</b>: control of a real customer’s account to order devices or add lines.</li><li><b>SIM swap and port-out fraud</b>: moving the victim’s number to intercept codes.</li><li><b>Device fraud</b>: theft, false loss claims on insurance, unlocking and resale.</li><li><b>Usage fraud</b>: international revenue share fraud, Wangiri (one-ring call-back scams), SIM boxes that bypass interconnect charges.</li><li><b>Dealer and insider fraud</b>: fake activations for commission, bribed SIM swaps.</li><li><b>Robocalls and spoofing</b> that harm customers.</li></ul>', lvl: 'core' },
    { q: 'How would you design controls against SIM swap fraud?', a: 'Layered. (1) <b>Authentication</b> that does not rely on the number itself: account PIN, app approval on a trusted device, government ID in store. (2) <b>System enforcement</b>: the agent tool cannot submit the change without a recorded authentication result. (3) <b>Risk scoring</b>: recent contact-detail changes, unusual channel, new device, time of day, agent history. (4) <b>Notification</b> to the existing device, email and app before or as the change happens, with a quick way to stop it. (5) <b>Account lock</b> the customer can set to refuse SIM changes and ports. (6) <b>Velocity limits</b> per agent and store. (7) <b>Audit</b>, and a SIM swap signal exposed to banks. US FCC rules adopted in November 2023 require secure authentication and customer notification for SIM changes and port-outs; check the dates in force.', fu: 'What about legitimate urgency, a customer with a broken phone abroad? Provide a slower high-assurance path rather than a weak fast one.', lvl: 'deep' },
    { q: 'What is CPNI and how does it affect system design?', a: 'Customer proprietary network information is data a carrier has because it provides the service: who was called and when, services subscribed, usage and billing detail. US law (section 222 of the Communications Act and FCC rules) requires carriers to protect it, to authenticate customers before disclosing it, to limit its use for marketing without approval, and to notify of breaches. Design consequences: authentication gates in every channel, masking in care tools and logs, role-based access with reason codes, access audit, data minimisation in analytics, and an incident process. What it means for models and campaigns is on <a href="tel-data-migration-ai.html">Customer data, churn models &amp; migrations</a>.', lvl: 'core' },
    { q: 'Which other US regulations should a telecom engineer recognise?', a: '<ul><li><b>E911</b>: emergency calls must be routed to the right public-safety answering point with a callback number and the caller’s location; text-to-911 where supported.</li><li><b>CALEA</b>: networks must be technically able to carry out court-authorised lawful intercept.</li><li><b>TCPA</b>: consent requirements for automated calls and texts.</li><li><b>STIR/SHAKEN</b> and robocall mitigation obligations.</li><li><b>Local number portability</b> rules.</li><li><b>Lifeline</b>: a federal subsidy for low-income subscribers with eligibility verification.</li><li><b>Accessibility</b>: hearing-aid compatibility, real-time text, accessible billing.</li><li><b>FCRA</b> for credit decisions, and state privacy laws.</li></ul>Know what each protects; do not quote thresholds you cannot verify.', lvl: 'core' },
    { q: 'How do Wangiri and international revenue share fraud work?', a: '<b>Wangiri</b> (“one ring and cut”): robots call many numbers and hang up after one ring from a premium or high-cost international number; curious victims call back and are kept on the line. <b>IRSF</b>: the fraudster obtains SIMs (by subscription fraud, theft or roaming abuse) and generates large volumes of calls to number ranges from which they receive a share of termination fees. The home operator must pay the wholesale charges even if the retail customer never pays. Defences: destination-range analytics, real-time thresholds, default barring for new lines, fast roaming data exchange and industry blocklists of abused ranges.', lvl: 'deep' },
    { q: 'How would you model instalment plans and promotional credits in a database?', a: 'A <code>device_loan</code> row per financed device: line, IMEI, financed amount, term, regular and final instalment, status (active, paid off, accelerated, written off). A <code>loan_instalment</code> row per billed instalment with invoice reference; balance is derived. A separate <code>promo_credit_schedule</code>: line, monthly amount, total months, months applied, eligibility conditions, status (active, completed, forfeited) and the reason it ended. Events: loan created, instalment billed, payoff, acceleration on cancel, credit applied, credit forfeited. Never net the two in storage.', lvl: 'deep' },
    { q: 'What is device protection and why is it a system in itself?', a: 'An optional monthly insurance or service contract covering loss, theft and damage, often provided with an insurer partner. It needs enrolment windows (usually only at or shortly after purchase), a monthly premium on the bill, claims with a deductible, replacement-device logistics, and fraud checks on claims (false loss followed by resale). A stolen-device claim also triggers IMEI blocklisting and, for a financed device, leaves the original loan in place.', lvl: 'deep' },
    { q: 'How do telecom rules differ outside the US?', a: 'The themes are the same (licensing, number portability, consumer protection, lawful intercept, privacy) but the bodies and details differ. In the EU, GDPR and the ePrivacy rules govern customer and traffic data and national regulators enforce telecom law. In India the Department of Telecommunications licenses operators and TRAI regulates tariffs, quality and portability, with mandatory identity verification of every subscriber. Compare markets on <a href="cmp-telecom.html">the telecom comparison page</a>. Design rule: jurisdiction and effective date are inputs, never constants.', lvl: 'core' }
  ],
  code: [
    { title: 'Loan and credit schedules (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

/** Interest-free device loan. The last instalment absorbs the rounding remainder. */
record DeviceLoan(BigDecimal price, BigDecimal downPayment, int termMonths, int instalmentsBilled) {

    BigDecimal financed() { return price.subtract(downPayment); }

    BigDecimal regularInstalment() {
        return financed().divide(BigDecimal.valueOf(termMonths), 2, RoundingMode.DOWN);
    }

    BigDecimal instalment(int n) {                                 // n = 1..termMonths
        if (n < termMonths) return regularInstalment();
        return financed().subtract(regularInstalment().multiply(BigDecimal.valueOf(termMonths - 1L)));
    }

    BigDecimal billedSoFar() {
        BigDecimal sum = BigDecimal.ZERO;
        for (int n = 1; n <= instalmentsBilled; n++) sum = sum.add(instalment(n));
        return sum;
    }

    /** Due immediately if the line is cancelled or the customer pays off early. */
    BigDecimal balance() { return financed().subtract(billedSoFar()); }
}

/** Promotion or trade-in value delivered as conditional monthly bill credits. */
record CreditSchedule(BigDecimal total, int months, int applied) {

    BigDecimal monthly() { return total.divide(BigDecimal.valueOf(months), 2, RoundingMode.DOWN); }

    BigDecimal received() { return monthly().multiply(BigDecimal.valueOf(applied)); }

    /** What the customer loses if the line stops qualifying now. */
    BigDecimal forfeitedOnCancel() { return total.subtract(received()); }
}

record CancelQuote(BigDecimal loanBalanceDue, BigDecimal creditsForfeited) {
    static CancelQuote of(DeviceLoan loan, CreditSchedule credits) {
        return new CancelQuote(loan.balance(), credits.forfeitedOnCancel());
    }
}`, note: 'Two records, two lifecycles. A cancellation quote reads both but never merges them.' },
    { title: 'Velocity rules and SIM-change audit (Postgres)', lang: 'sql', code: `CREATE TABLE application (
  id             bigserial PRIMARY KEY,
  submitted_at   timestamptz NOT NULL DEFAULT now(),
  channel        text NOT NULL,
  address_hash   text NOT NULL,          -- normalised delivery address, hashed
  device_fp      text,                   -- browser or app device fingerprint
  card_fp        text,                   -- payment card token
  decision       text
);
CREATE INDEX ON application (address_hash, submitted_at);
CREATE INDEX ON application (device_fp, submitted_at);

-- Velocity: how many applications share a key with this one in the last 24 hours?
SELECT a.id,
       count(*) FILTER (WHERE b.address_hash = a.address_hash) AS same_address_24h,
       count(*) FILTER (WHERE b.device_fp   = a.device_fp)     AS same_device_24h,
       count(*) FILTER (WHERE b.card_fp     = a.card_fp)       AS same_card_24h
FROM   application a
JOIN   application b
       ON  b.submitted_at >  a.submitted_at - interval '24 hours'
       AND b.submitted_at <= a.submitted_at
       AND (b.address_hash = a.address_hash OR b.device_fp = a.device_fp OR b.card_fp = a.card_fp)
WHERE  a.id = 1234
GROUP  BY a.id;

-- High-risk changes: no row without a recorded authentication, enforced by the schema.
CREATE TABLE sim_change (
  id               bigserial PRIMARY KEY,
  subscriber_id    bigint      NOT NULL,
  kind             text        NOT NULL CHECK (kind IN ('SIM_SWAP','ESIM_DOWNLOAD','PORT_OUT')),
  requested_at     timestamptz NOT NULL DEFAULT now(),
  channel          text        NOT NULL,
  agent_id         text,
  auth_method      text        NOT NULL CHECK (auth_method IN ('ACCOUNT_PIN','APP_APPROVAL','ID_IN_STORE','ALT_CONTACT_OTP')),
  auth_event_id    bigint      NOT NULL,          -- reference to the authentication record
  risk_score       numeric(5,2),
  notified_at      timestamptz,
  jurisdiction     text        NOT NULL DEFAULT 'US'
);

-- Agents with unusual SIM-change volume today.
SELECT agent_id, count(*) AS changes
FROM   sim_change
WHERE  requested_at >= date_trunc('day', now()) AND agent_id IS NOT NULL
GROUP  BY agent_id
HAVING count(*) > 10
ORDER  BY changes DESC;`, note: 'The allowed authentication methods deliberately exclude a text code to the number being changed. Thresholds such as 10 are policy values and belong in configuration.' }
  ]
});
