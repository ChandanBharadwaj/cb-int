IA.register({
  track: 'domain',
  slug: 'tel-data-migration-ai',
  title: 'Customer data, churn models & migrations',
  tagline: 'Two jobs that look different and rest on the same foundation. A <b>churn model</b> asks what a customer will do next. A <b>billing migration</b> asks whether two systems agree about what the customer has now. Both fail for the same reason: nobody pinned down who the customer is, as of which date, according to which system.',
  tldr: {
    problem: 'Operators hold more data about a customer than almost any other business, spread over network, billing, care and app systems that identify people differently. Models trained on it look brilliant in the notebook and lose money in the campaign. Billing stacks inherited through mergers run side by side for years, and every migration weekend risks tens of thousands of wrong bills.',
    model: 'Start with an <b>identity graph</b> (line, account, person, household) and events with two dates: when it happened and when we knew. On top of that, a <b>decision</b> is: eligible? allowed (consent, contact limits)? worth it (uplift × value − cost)? A <b>migration</b> is: map, convert, <b>run both</b> on real accounts, explain every difference, move a wave, reconcile, repeat. One system owns each account at any moment.',
    hook: 'For a model ask: “<b>would this customer behave differently because of us?</b>”, not “will they leave?”. For a migration ask: “<b>can we explain every difference to the cent?</b>”, not “do the totals match?”.',
    facts: [
      { v: 'uplift', l: 'chance of leaving without the offer minus chance of leaving with it. The number an offer should be targeted on; propensity alone is only the first of the two' },
      { v: '30 days', l: 'minimum wait in US CPNI rules between an opt-out notice to a customer and treating silence as approval for the marketing use it describes' },
      { v: '1% = 10,000', l: 'wrong bills per million accounts. Why shadow billing is gated on unexplained differences, and a “99% match” is not good news' }
    ]
  },
  intro: {
    what: 'The first half of this page is about using customer data: where it comes from, how to join it, what the law and the customer allow, how a churn score becomes a decision, and how you find out whether it worked. The second half is about moving customers between billing systems, usually after an acquisition: catalogues, old plans, waves, comparison of bills, cutover and rollback. <a href="tel-bss-oss.html">BSS &amp; OSS</a> describes the systems involved and <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a> how a bill is made.',
    analogy: { icon: '🩺', title: 'A doctor and a hospital merger', text: 'A good doctor does not give a drug to the patient who is most ill, nor to the one who will recover anyway, but to the one it will help. That is uplift. When two hospitals merge, nobody tips both filing cabinets into one on a Saturday night. They match patients carefully (is this the same Maria Silva?), move ward by ward, have both systems print the same medication list for a while, and investigate every line that differs before the old cabinet is closed.' },
    steps: [
      { t: 'Collect events', d: 'Network sessions and quality, usage, bills, payments, orders, care contacts, app and web activity, store visits. Each event keeps its source, its key, the time it happened and the time it arrived.' },
      { t: 'Resolve identity', d: 'Tie line, SIM, device, account, login, person and household together, with dates. The payer is not the user: a parent pays for a child’s line. See identifiers on <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle</a>.' },
      { t: 'Check permission', d: 'Attach consent and legal limits to the <b>use</b>, not only to the table: running the service, preventing fraud, marketing related services and sharing with partners are separate purposes with separate rules.' },
      { t: 'Score and decide', d: 'Models estimate chance of leaving, effect of an offer, and value. A decision layer applies eligibility, contact policy and budget, and picks an action or none.' },
      { t: 'Act and measure', d: 'The action goes to app, message or agent. A random <b>holdout</b> group gets nothing. Compare the groups over several bills. This is the only honest proof.' },
      { t: 'Migrate: map and convert', d: 'For a billing merger: match catalogues, decide the fate of each old plan, convert accounts with balances, device loans, promotions, tax status and history.' },
      { t: 'Shadow bill', d: 'Feed the same usage and events to old and new systems, compare the bills <b>line by line</b>, sort differences into causes, fix the mapping, repeat until the unexplained rate passes the gate.' },
      { t: 'Move in waves', d: 'Staff first, then simple accounts, then complicated ones. Each wave: freeze changes briefly, convert, verify, switch the owner, watch the first real bill. Then the next wave.' }
    ],
    widget: 'tel-data-migration-ai-intro',
    terms: [
      ['identity graph', 'Links between identifiers (IMSI, MSISDN, account, email, device, address) with confidence and dates.'],
      ['point-in-time', 'Using only what was known at the moment the decision would have been made.'],
      ['label window', 'The period after the snapshot in which you look for the outcome, for example “left between day 7 and day 37”.'],
      ['leakage', 'A feature that contains the answer, such as “port-out PIN requested”, or data recorded after the snapshot.'],
      ['propensity', 'Probability that something will happen, such as leaving, if nothing changes.'],
      ['uplift', 'Difference in that probability caused by an action. Needs an experiment to estimate.'],
      ['contact policy', 'Limits on how often, when and on which channel a customer is approached, across all teams.'],
      ['grandfathering', 'Letting existing customers keep a plan that is no longer sold, with its price and rules.'],
      ['shadow bill', 'A bill calculated by the new system and not sent, to be compared with the real one. Also called parallel run.'],
      ['wave', 'A group of accounts migrated together, chosen by risk and similarity.'],
      ['cutover', 'The moment when the new system becomes the owner of an account.'],
      ['strangler pattern', 'Replacing a system gradually by routing one function or customer group after another to the new one until nothing is left on the old.']
    ]
  },
  visual: {
    title: 'Migration wave planner with a shadow-bill gate',
    caption: 'One million accounts move in five waves, from staff to the oldest plans. Run the shadow bills for a wave, read which causes of difference appear, fix the mappings you choose, then migrate. The gate blocks a wave with more than 0.5% unexplained differences. Switch it off to see the price of speed: weeks saved against wrong bills sent. Rates and durations are illustrative; the pattern, that each new customer group brings its own kind of error, is not.'
  },
  gotchas: [
    { trap: 'Sending the offer to the customers most likely to leave', why: 'Some have already decided (lost causes) and take nothing or take the credit and go. Many with a middling score would have stayed (sure things) and are paid to do so. A few are reminded by the message that their contract is over (sleeping dogs).', fix: 'Target by expected value: uplift × value kept − cost of the offer × chance it is used. Estimate uplift from a randomised test, not from last year’s campaign, where agents chose whom to call.' },
    { trap: 'Leakage that looks like skill', why: '“Called the retention line”, “asked for the port-out PIN”, “autopay removed yesterday” are steps of leaving, not early signs. The model scores superbly offline and in practice points at people already on the way out, days too late.', fix: 'Take features as of a <b>snapshot date</b> using arrival time, leave a <b>gap</b> before the label window long enough to act in, and drop or question any feature that is suspiciously strong. Ask for each: would we have known this then?' },
    { trap: 'Splitting train and test at random', why: 'Rows of the same customer, and of other lines in the same household, land on both sides. Price changes and competitor launches of the test period leak into training. The estimate is too good.', fix: 'Split by time (train on months 1–9, validate on 10–11, test on 12) and keep an account wholly on one side. Report precision in the top slice that the budget can reach, and calibration, because the value formula uses the probability itself.' },
    { trap: 'Each team counts its own messages', why: 'Marketing, collections, device upgrades and care surveys each respect “two a month”. The customer receives eight. Opt-outs rise, and the number is lost to every team, including for outage notices.', fix: 'One contact policy service that every channel asks before sending, with priorities (service and legal notices first), quiet hours, suppression while a complaint is open, and a customer-level cap. Record the refusals too.' },
    { trap: 'Assuming that owning the data means being allowed to use it', why: 'In the US, <b>CPNI</b> (who was called, which services, usage, billing detail) may be used to run and bill the service and to market within the kind of service already bought. Marketing other communication services needs opt-out or opt-in approval, and most other uses need opt-in. In the EU, traffic and location data are restricted further, and state privacy laws add to it in the US.', fix: 'Tag fields with source and category, tag every use with a purpose, and let the platform refuse the join. Carry consent as dated events so that you can prove its state on the day of use. Training a model on data is a use as well. Get legal review; rules have moved often, also on whether internet usage counts.' },
    { trap: 'Declaring victory because totals match', why: 'Old and new bill runs differ by 0.02% in total. Inside are 6,000 accounts billed 25 too much and 6,100 billed 25 too little. Netting hides everything that matters to a customer.', fix: 'Compare per account, per line and per charge type. Classify each difference: equal, within rounding, expected and approved, unexplained. Gate on the <b>share of accounts</b> with an unexplained difference and on the largest single one.' },
    { trap: 'Writing to both systems “to be safe”', why: 'Dual write has no common transaction. One write fails, retries arrive in another order, and the two systems drift apart. Later nobody can say which is right, and a rollback loses whichever changes only one side had.', fix: 'One owner per account, recorded as data. Writes go to the owner; the other side is fed <b>from</b> the owner through an outbox or change data capture, in order, idempotently. Reconcile anyway, daily.' },
    { trap: 'Planning a rollback that expires', why: 'Going back is easy on Sunday morning. After the first real bill, a payment, two plan changes and a port-out, the old system’s copy is wrong. Restoring it cancels real events.', fix: 'Write down the last point of return for each wave, and what makes it (usually the first invoice). Before it: switch owner back and replay the few changes. After it: fix forward, with a team and a budget for corrections and credits ready in advance.' },
    { trap: 'Letting a language model decide the plan mapping', why: 'A model asked to map 3,000 old plan codes gives an answer for each, including those where nothing equivalent exists. Its confident sentence about “same benefits” hides that the old plan had free calls to one country.', fix: 'Use it to <b>propose</b>: extract terms from old documents, suggest the nearest plan with the differences listed by attribute, group similar mismatches. Check every proposal with rules on structured attributes and with shadow bills on real accounts, and have a product owner sign it.' }
  ],
  scenarios: [
    { title: 'The best model the team ever had', symptom: 'A churn model reaches 0.94 AUC offline. In the pilot the targeted group leaves at the same rate as the holdout.', diagnose: 'Rank features by importance and look at their time stamps. The top one is “number of care contacts in the last 5 days”, filled up to the day of leaving.', cause: 'Features came from the current customer table, not from the snapshot date. Cancellation calls were counted as signals. For live customers this value was usually zero.', fix: 'Rebuild from events with arrival times, add a gap of one or two weeks, and split by time. AUC falls to a believable level. Then test the offer with random assignment: the question for the business is not whether the ranking is good but whether the action changes anything.' },
    { title: 'Offers for people who asked to be left alone', symptom: 'The regulator forwards complaints: customers who had opted out of marketing got a text about home internet.', cause: 'The opt-out was stored per phone number in the messaging tool. After two accounts were merged, the campaign used the household’s other number. Consent did not follow the identity.', fix: 'Hold consent at person <b>and</b> number level, resolve to the strictest at send time, and check at the moment of sending rather than when the list is built. Merging identities must merge refusals. Keep the evidence of each check.' },
    { title: 'Wave 3: families are charged double discounts', symptom: 'After two clean waves, 3.6% of accounts in the third have shadow bills that differ, all of them multi-line.', cause: 'The old system applied the multi-line discount before autopay discount, the new one after. Single-line customers of the first waves could never show it.', fix: 'Make waves by <b>feature</b> as well as by size, so that each kind of account appears in an early sample: a “one of everything” wave of a few hundred real accounts. Record the discount order in the mapping specification, fix, run again, and only then continue.' },
    { title: 'A cutover night that collides with fraud controls', symptom: 'During a brand merger 200,000 customers get new eSIM profiles in a week. Banks block one-time codes, and the operator’s own SIM-change alerts flood customers and care.', cause: 'A mass SIM change looks exactly like a wave of SIM swap fraud. Nobody had told the fraud team, partners, or customers, and in the US the rules on notice, authentication and account locks apply to such changes too.', fix: 'Prefer changes that keep the SIM. Where new profiles are needed: small daily quotas, notice beforehand through an authenticated channel, a clear way to verify that the message is genuine, coordination with the fraud team and with the “recent SIM change” signal offered to banks. Real fraudsters use such weeks, so do not simply switch the controls off. See <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Keeping a customer is worth 600. The offer costs 40 for everyone who stays and takes it. For three segments you know the chance of leaving without and with the offer. Print the expected value per customer contacted.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal value(String leaveNoOffer, String leaveWithOffer) {
        BigDecimal before = new BigDecimal(leaveNoOffer), after = new BigDecimal(leaveWithOffer);
        BigDecimal gain = before.subtract(after).multiply(new BigDecimal("600"));          // uplift x value
        BigDecimal cost = BigDecimal.ONE.subtract(after).multiply(new BigDecimal("40"));   // paid to all who stay
        return gain.subtract(cost).setScale(2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        System.out.println(value("0.50", "0.47") + " " + value("0.15", "0.08") + " " + value("0.05", "0.07"));
    }
}`, options: ['18.00 42.00 -12.00', '-3.20 5.20 -49.20', '-22.00 2.00 -52.00', '278.80 53.20 -9.20'], answer: 1, run: true, expect: '-3.20 5.20 -49.20', explain: 'The riskiest segment loses money: the offer hardly changes their mind. The 15% segment earns 5.20 each. The third is annoyed by the message and leaves more often. A ranking by churn risk would have picked them in exactly the wrong order. Note that the cost is paid also to those who would have stayed anyway.' },
    { kind: 'predict', q: 'Features are frozen on 30 June 2026. Actions need a week, so the label window starts 7 days later and lasts 30 days (start inclusive, end exclusive). Customers who leave inside the gap are excluded. Print the label for five customers.', code: `import java.time.LocalDate;

public class Main {
    static String label(LocalDate left) {
        LocalDate snapshot = LocalDate.of(2026, 6, 30);
        LocalDate from = snapshot.plusDays(7), to = from.plusDays(30);
        if (left == null || !left.isBefore(to)) return "0";
        return left.isBefore(from) ? "X" : "1";
    }
    public static void main(String[] a) {
        LocalDate[] left = { LocalDate.of(2026, 7, 3), LocalDate.of(2026, 7, 20), LocalDate.of(2026, 8, 10),
                             null, LocalDate.of(2026, 8, 6) };
        StringBuilder sb = new StringBuilder();
        for (LocalDate d : left) sb.append(label(d)).append(' ');
        System.out.println(sb.toString().trim());
    }
}`, options: ['1 1 0 0 0', 'X 1 0 0 1', 'X 1 0 0 0', '0 1 1 0 0'], answer: 2, run: true, expect: 'X 1 0 0 0', explain: 'The window is 7 July to 5 August; 6 August is outside. The customer who left on 3 July could not have been reached in time, so counting them as a success of prediction would flatter the model. The one who left on 10 August is a 0 here and may be a 1 for the next snapshot.' },
    { kind: 'predict', q: 'Six shadow bills are compared with the real ones. Differences up to 0.02 are rounding. An approved price change of 2.00 applies to account 104. Print equal, explained and unexplained counts, the net difference in total, and the gate decision at 0.5%.', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Pair(int account, String oldBill, String newBill) {}

    public static void main(String[] a) {
        List<Pair> bills = List.of(new Pair(101, "84.00", "84.00"), new Pair(102, "55.10", "55.11"),
            new Pair(103, "120.00", "95.00"), new Pair(104, "60.00", "62.00"),
            new Pair(105, "45.50", "45.50"), new Pair(106, "70.00", "95.00"));
        Map<Integer, BigDecimal> approved = Map.of(104, new BigDecimal("2.00"));
        int equal = 0, explained = 0, open = 0;
        BigDecimal net = BigDecimal.ZERO;
        for (Pair p : bills) {
            BigDecimal d = new BigDecimal(p.newBill()).subtract(new BigDecimal(p.oldBill()));
            net = net.add(d);
            BigDecimal rest = d.subtract(approved.getOrDefault(p.account(), BigDecimal.ZERO)).abs();
            if (d.signum() == 0) equal++;
            else if (rest.compareTo(new BigDecimal("0.02")) <= 0) explained++;
            else open++;
        }
        boolean go = open * 1000 <= bills.size() * 5;
        System.out.println(equal + " " + explained + " " + open + " net " + net + " " + (go ? "GO" : "HOLD"));
    }
}`, options: ['2 2 2 net 2.01 HOLD', '2 2 2 net 52.01 HOLD', '3 2 1 net 2.01 GO', '2 1 3 net 2.01 HOLD'], answer: 0, run: true, expect: '2 2 2 net 2.01 HOLD', explain: 'In total the runs differ by only 2.01 on 434.60, and two of them is the approved change. Yet one customer would be undercharged by 25 and another overcharged by 25. Netting hides both. Compare per account; and use both the share of affected accounts and the size of the worst one as gates.' },
    { kind: 'concept', q: 'Monthly churn is 2.0%. A test should detect a fall to 1.7%. Roughly how many customers does each group need? (Rule of thumb for 80% power at 5% significance: n ≈ 16 × p × (1 − p) ÷ d², with p the average rate.)', options: ['About 300', 'About 3,200', 'About 32,000', 'About 3.2 million'], answer: 2, explain: 'p = 0.0185, d = 0.003: 16 × 0.0185 × 0.9815 ÷ 0.000009 ≈ 32,300 per group. Small effects on rare events need large groups. A pilot with 2,000 customers can test whether the plumbing works, not whether the offer pays. Several months of outcome, or a richer target group, bring the number down.' },
    { kind: 'concept', q: 'Before cutover an account’s changes go to the old system; afterwards to the new one. A plan change arrives two minutes after the switch from a store that cached “old” as the owner. What is the safest design?', options: ['Accept it in the old system and copy it over at night', 'Reject the write in the old system because it no longer owns the account, and let the caller look up the owner again and retry with the same idempotency key', 'Write to both', 'Ask the customer to come back tomorrow'], answer: 1, explain: 'Ownership must be enforced by the systems, not trusted to caches: the old one refuses writes for accounts marked as moved. The retry goes through the router to the new owner, and the key prevents a double order if the first attempt had half succeeded.' },
    { kind: 'concept', q: 'What should happen to a customer on a 9-year-old plan with an unlimited calling feature that the new catalogue does not have?', options: ['Move them to the nearest plan and say nothing', 'Decide explicitly: build the plan in the new catalogue as closed to new sales, or offer a move with a clear benefit and the notice that law and contract demand, after sizing the group and its value', 'Leave the old system running for them for ever', 'Cancel the line'], answer: 1, explain: 'Each old plan needs one of three fates: carry over, convert with notice, or retire with consent. Size decides much: 400,000 customers on a plan justify configuration work; 90 may be handled personally. Silent changes to price or benefits are how a migration becomes a legal case.' },
    { kind: 'concept', q: 'A next-best-offer service must answer the app in 100 ms, but its features come from a nightly batch. A customer paid an overdue bill an hour ago and is still shown a payment reminder. What is the proportionate fix?', options: ['Run the whole batch every minute', 'Keep slow features nightly and update a few fast ones (payment, open outage, open order, last contact) from events in an online store, with the time of each value checked at decision', 'Remove the reminder', 'Train a bigger model'], answer: 1, explain: 'Tenure does not change in an hour; payment status does. Split features by how fast they go stale. Use the same definitions for training and serving so the two do not diverge, and prefer to do nothing when a needed value is too old.' }
  ],
  interview: [
    { q: 'What data does an operator have about a customer, and how reliable is each source?', a: '<ul><li><b>Network</b>: sessions, cells, quality, device. Large, objective, keyed by IMSI and IMEI; sensitive because of location.</li><li><b>Billing</b>: plan, charges, payments, disputes. The most trusted, monthly rhythm.</li><li><b>CRM and orders</b>: products, contract dates, addresses; often duplicated after mergers.</li><li><b>Care</b>: contacts, reasons, transcripts; rich, but reason codes are chosen in a hurry.</li><li><b>Digital</b>: app and web behaviour, keyed by login or cookie.</li><li><b>External</b>: credit data, coverage of competitors, area statistics.</li></ul>Join on a stable line and account id with dates, never on the phone number alone, because numbers move and are recycled.', lvl: 'core' },
    { q: 'How do you resolve identity across account, line, person and household?', a: 'Keep four entities and dated links. <b>Account</b>: who pays. <b>Line</b>: the subscription. <b>Person</b>: a user or contact. <b>Household</b>: an estimate from address, shared account and surname, never a fact. Link by certain keys first (verified email, login, account), then by scored matching with a threshold and a review band. Store why two records were linked so that it can be undone. Merging wrongly is worse than not merging: it can show one person another’s data. State the grain of every model: churn is decided per line, but often for the whole account at once.', lvl: 'deep' },
    { q: 'What limits apply to using this data for marketing?', a: 'US, principle: <b>CPNI</b> rules under section 222 of the Communications Act. No extra approval to provide and bill the service, prevent fraud, or market offers in the category the customer already buys. Marketing other communications services by the carrier or its affiliates needs opt-out or opt-in approval; an opt-out notice must be in writing or electronic and allow at least 30 days. Most other disclosure needs opt-in. Texts and automated calls also fall under the TCPA. In the EU, GDPR plus ePrivacy: traffic and location data are tightly limited, people can object to profiling for marketing, and purely automated decisions with a serious effect have special rules. Design: purpose tags, consent as dated events, check at send time, evidence kept. Then ask the privacy office, since the scope has changed several times.', lvl: 'deep' },
    { q: 'How would you build a churn model from start to finish?', a: '<ol><li>Define the event: voluntary leave of a postpaid phone line; non-payment is another model.</li><li>Pick a cadence: monthly snapshots, 7 to 14 days gap, 30 or 60 days window.</li><li>Features as of the snapshot: tenure, end of device instalments, price change, trend of usage, failed calls at home cell, bill shocks, open complaints, lines on the account, competitor build-out.</li><li>Gradient-boosted trees as a strong first choice, or survival models for “when”.</li><li>Split by time and by account; check calibration, lift in the reachable top slice, stability by segment and fairness.</li><li>Explain top reasons for the agent.</li><li>Hand over to a decision with value and cost, run a randomised test.</li><li>Monitor drift, and remember that acting on the score changes future training data: keep a small untouched group.</li></ol>', lvl: 'core' },
    { q: 'Propensity versus uplift: show it with numbers.', a: 'Value of keeping a customer 600, offer cost 40. Segment A leaves at 50%, with offer 47%: 0.03 × 600 − 0.53 × 40 = 18 − 21.20 = <b>−3.20</b> each. Segment B leaves at 15%, with offer 8%: 42 − 36.80 = <b>+5.20</b>. A propensity list starts with A. Uplift needs data where the offer was given at random; then fit two models (with and without treatment) and subtract, or use a method made for it such as causal forests. Judge it by uplift per decile on a randomised holdout, not by AUC, as no single customer ever shows both outcomes.', fu: 'What if you may not withhold offers? Randomise among types of offers or the time of contact, or start with those near the threshold, where nobody knows which is better.', lvl: 'deep' },
    { q: 'What does a next-best-offer system look like in real time?', a: 'Event or page view → fetch the profile and features from an online store → eligibility and consent → models for response, uplift and value → arbitration with service messages first → contact policy → answer within the latency budget, with a safe default if anything times out. All candidates, scores, the version and the reason are logged. Outcomes come back through the event stream and become training data. Typical stack: Kafka for events, a Java service for the decision and rules, a key-value store or Redis for online features, Python for training, a feature definition shared by both sides. Rules that legal or business owners change belong in data with dates.', lvl: 'deep' },
    { q: 'How would you lay out the data platform for this?', a: 'A <b>lakehouse</b>: raw events kept unchanged and append-only, then cleaned and conformed tables with resolved ids and history, then marts for features, reporting and finance. <b>Streaming</b> where minutes matter (outages, fraud, payments, usage thresholds) and batch where they do not. Things that decide success: event time and arrival time on every row, late data handled by re-computation, one definition of “active line”, personal data in separate protected columns with masking, deletion that reaches copies and features, lineage from a bill field to the dashboard. Reconcile with billing daily, because if the platform disagrees with the bill nobody believes it.', lvl: 'core' },
    { q: 'Two operators merge. Outline the billing consolidation.', a: '<ol><li><b>Decide the target</b> and stop building new features on the source.</li><li><b>Inventory</b>: plans, discounts, promotions, taxes, dunning states, interfaces, reports, open disputes. Count customers for each.</li><li><b>Map</b> each plan: carry over, convert, retire. Get it signed by product, legal and finance.</li><li><b>Coexist</b>: a routing layer knows which system owns an account; stores, app and care work with either.</li><li><b>Convert</b> with repeatable jobs; rehearse on full copies with masked data.</li><li><b>Shadow bill</b> for at least one or two full cycles per account type.</li><li><b>Waves</b> with gates, freeze, verification, hypercare.</li><li><b>Tell customers</b>: what changes, new account number, autopay, app login.</li><li><b>Retire</b>: keep read access to old bills for the legal period, then switch off. Savings only come at this last step.</li></ol>', lvl: 'core' },
    { q: 'What exactly gets converted, and what is usually forgotten?', a: 'Obvious: accounts, lines, plans, SIM and number links, addresses, open balance. Easily forgotten: usage counters of the running cycle, prorations in flight, remaining months of bill credits and device loans, deposits and interest, payment arrangements and promises, autopay tokens (which may be bound to a payment provider), tax exemptions, consents and opt-outs, port-out PINs and account locks, authorised users, open orders and tickets, legal holds, dates that drive rights such as contract start, and the history care needs to answer “what was I charged in March?”. Rule: each field has an owner, a transformation, a default, and a check.', lvl: 'deep' },
    { q: 'How do you design shadow billing and its gate?', a: 'Select accounts by coverage of features, not only at random. Give both systems the same usage, orders and dates. Normalise names of charges, then match lines and classify: equal; rounding within a cent or two; <b>expected</b> (listed and approved, with amount); unexplained. Group the unexplained by likely cause with the accounts per cause, fix the biggest, run again. Gate for a wave: unexplained below a set share, say 0.5%, <b>and</b> no single difference above a set amount, <b>and</b> no known cause with overcharging, <b>and</b> tax and ledger totals agree. Example: at 1 million accounts 0.5% is still 5,000 people, so also plan how you will find and correct them after the first real bill.', fu: 'What if the old system is wrong? It happens. Decide case by case: correct, keep as an approved exception, or refund. Do not reproduce a mistake silently in the new system.', lvl: 'deep' },
    { q: 'Cutover night: what happens, and when can you still go back?', a: 'Freeze changes on the wave’s accounts and queue or refuse new orders; let work in flight finish; extract; convert; load; verify counts, balances and samples; switch the owner in the routing table; open; replay queued changes; run smoke tests with real accounts. Point of return: before opening, simply abandon. After opening but before the first invoice: switch the owner back and replay the few changes from the outbox. After the first invoice or payment allocation: forward only. Have criteria agreed beforehand, one person who decides, and a rehearsal with times measured. Avoid bill cycle days, month end and device launches.', lvl: 'deep' },
    { q: 'How do the strangler pattern and dual writes relate?', a: 'The <b>strangler</b> puts a routing layer in front and moves one capability or account group after another; the old system shrinks. It needs to answer for each request “who owns this?”. <b>Dual writing</b> tries to keep two owners and fails without a shared transaction. Instead: the owner writes its own state and an outbox row in a single transaction; a relay publishes it; the follower applies events by version and ignores old ones. The flow reverses at cutover. Add reconciliation by key and checksum, since any replication has gaps. Watch for loops: events that came from replication must not be sent back.', lvl: 'deep' },
    { q: 'After the merger, must numbers and SIMs change as well?', a: 'Not necessarily, and avoid it if you can. Moving <b>billing</b> needs neither. Moving the <b>network</b> can often be done with the old SIM: the merged network accepts both network codes, or old profiles roam at home, while over-the-air updates adjust settings. Phone numbers stay with the customer; the routing records in the porting database change to the new operator’s code in bulk, by arrangement with the number administrator. A new eSIM or card is only needed when keys or profiles cannot be carried over, or for old devices. If so: small quotas, strong authentication, notice first. US rules on SIM-change notice, authentication and account locks have been due since 17 December 2026 according to the FCC bureau’s November announcement.', lvl: 'deep' },
    { q: 'Where do AI agents help in a migration, and where not?', a: 'Good: reading old plan documents into structured attributes with a citation; proposing mappings with a list of differences; clustering thousands of bill differences and suggesting a cause; writing conversion code and test cases from the mapping sheet; answering care agents’ questions about what changed for a given account. Not: approving a mapping, waving through a gate, or changing accounts directly. Pattern: the agent writes a proposal to a table with evidence and confidence; a deterministic validator checks attributes and runs shadow bills; a person approves; an ordinary job applies it. Measure it like any other source of mappings: share accepted unchanged, and errors found later per hundred.', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: 'From search extracts read in December 2026. The full texts were not opened. Take this as orientation and get legal advice for real use.<ul><li><a href="https://www.law.cornell.edu/cfr/text/47/64.2007" target="_blank" rel="noopener">47 CFR 64.2007</a> and <a href="https://www.law.cornell.edu/cfr/text/47/64.2008" target="_blank" rel="noopener">64.2008</a>: approval and notice for using CPNI, including the 30-day wait. The summary of uses that need no approval follows the general structure of these rules.</li><li><a href="https://www.nelsonmullins.com/insights/alerts/fcc-download/all/fcc-sim-swap-and-port-out-fraud-compliance-deadline-set-for-dec-17" target="_blank" rel="noopener">Nelson Mullins (November 2026)</a> and the <a href="https://public-inspection.federalregister.gov/2026-23400.pdf" target="_blank" rel="noopener">Federal Register notice</a>: SIM-change and port-out rules, compliance date 17 December 2026. One tracker gives 18 December for the port-out part.</li></ul>Uplift, sample size and migration practice are standard methods. All values, costs and mismatch rates are invented examples.', lvl: 'core' }
  ],
  code: [
    { title: 'Point-in-time training set (Postgres)', lang: 'sql', code: `CREATE TABLE customer_event (
  line_id     bigint      NOT NULL,
  kind        text        NOT NULL,          -- BILL, PAYMENT_FAILED, CARE_CONTACT, DROPPED_CALL, PRICE_CHANGE ...
  value       numeric(12,2),
  happened_at timestamptz NOT NULL,          -- when it was true in the world
  arrived_at  timestamptz NOT NULL           -- when our platform could first have used it
);
CREATE TABLE line_history (
  line_id bigint NOT NULL, account_id bigint NOT NULL, activated_on date NOT NULL,
  left_on date, left_reason text, PRIMARY KEY (line_id));

WITH p AS (SELECT date '2026-06-30' AS snap, 7 AS gap_days, 30 AS window_days),
base AS (                                    -- lines alive at the snapshot and still alive after the gap
  SELECT l.*, p.snap, p.snap + p.gap_days AS label_from, p.snap + p.gap_days + p.window_days AS label_to
  FROM line_history l, p
  WHERE l.activated_on <= p.snap
    AND (l.left_on IS NULL OR l.left_on >= p.snap + p.gap_days))
SELECT b.line_id, b.account_id,              -- account_id is the unit for the train/test split
       b.snap - b.activated_on                                              AS tenure_days,
       count(*) FILTER (WHERE e.kind = 'PAYMENT_FAILED')                    AS failed_payments_90d,
       count(*) FILTER (WHERE e.kind = 'CARE_CONTACT')                      AS care_contacts_90d,
       count(*) FILTER (WHERE e.kind = 'DROPPED_CALL')                      AS dropped_calls_90d,
       coalesce(max(e.value) FILTER (WHERE e.kind = 'BILL')
              - avg(e.value) FILTER (WHERE e.kind = 'BILL'), 0)             AS bill_shock,
       (b.left_on >= b.label_from AND b.left_on < b.label_to
        AND b.left_reason IN ('PORT_OUT','CUSTOMER_REQUEST')) IS TRUE       AS label
FROM base b
LEFT JOIN customer_event e
       ON e.line_id = b.line_id
      AND e.happened_at >= b.snap - 90
      AND e.arrived_at  <  b.snap + 1        -- the line that prevents leakage
GROUP BY b.line_id, b.account_id, b.snap, b.activated_on, b.left_on, b.left_reason, b.label_from, b.label_to;`, note: 'Filter on arrival time, not on event time: a roaming record from 28 June that arrived on 4 July was unknown at the snapshot. Lines that left for non-payment get label 0 here; removing them is a defensible alternative.' },
    { title: 'Compare bills and decide the gate (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.*;

record ChargeKey(long lineId, String chargeType) {}             // charge names normalised to one vocabulary
record Bill(long accountId, Map<ChargeKey, BigDecimal> charges) {}

sealed interface Diff {
    record Equal() implements Diff {}
    record Rounding(BigDecimal amount) implements Diff {}
    record Expected(String approvalId, BigDecimal amount) implements Diff {}
    record Unexplained(ChargeKey key, BigDecimal amount) implements Diff {}
}

record Approval(String id, String chargeType, BigDecimal amount) {}
record GateResult(boolean go, BigDecimal unexplainedPct, BigDecimal worst, Map<String, Long> accountsByCause) {}

final class ShadowBilling {
    static final BigDecimal CENTS = new BigDecimal("0.02");

    static List<Diff> compare(Bill oldBill, Bill newBill, List<Approval> approvals) {
        Set<ChargeKey> keys = new HashSet<>(oldBill.charges().keySet());
        keys.addAll(newBill.charges().keySet());                 // a charge missing on one side is a difference too
        return keys.stream().map(k -> {
            BigDecimal d = newBill.charges().getOrDefault(k, BigDecimal.ZERO)
                    .subtract(oldBill.charges().getOrDefault(k, BigDecimal.ZERO));
            if (d.signum() == 0) return new Diff.Equal();
            if (d.abs().compareTo(CENTS) <= 0) return new Diff.Rounding(d);
            return approvals.stream()
                    .filter(x -> x.chargeType().equals(k.chargeType()) && x.amount().compareTo(d) == 0)
                    .findFirst().<Diff>map(x -> new Diff.Expected(x.id(), d))
                    .orElseGet(() -> new Diff.Unexplained(k, d));
        }).toList();
    }

    /** Counts accounts, not money: errors that cancel out in total must still stop the wave. */
    static GateResult gate(Map<Long, List<Diff>> byAccount, BigDecimal maxPct, BigDecimal maxAmount) {
        if (byAccount.isEmpty()) return new GateResult(false, BigDecimal.ZERO, BigDecimal.ZERO, Map.of());   // no evidence, no go
        Map<String, Long> causes = new TreeMap<>();
        BigDecimal worst = BigDecimal.ZERO;
        long bad = 0;
        for (List<Diff> diffs : byAccount.values()) {
            Set<String> types = new HashSet<>();
            for (Diff d : diffs)
                if (d instanceof Diff.Unexplained(ChargeKey k, BigDecimal amount)) {
                    types.add(k.chargeType());
                    worst = worst.max(amount.abs());
                }
            if (!types.isEmpty()) bad++;
            types.forEach(t -> causes.merge(t, 1L, Long::sum));
        }
        BigDecimal pct = BigDecimal.valueOf(bad * 100).divide(BigDecimal.valueOf(byAccount.size()), 3, RoundingMode.HALF_UP);
        boolean go = pct.compareTo(maxPct) <= 0 && worst.compareTo(maxAmount) <= 0;
        return new GateResult(go, pct, worst, causes);
    }
}`, note: 'Grouping by charge type gives the work list: fix the cause with the most accounts first. An empty comparison returns “no go”, which prevents the classic success report from a job that compared nothing.' },
    { title: 'Did the offer work? Uplift by decile (Python)', lang: 'python', code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Row:
    score: float        # predicted uplift, made before the campaign
    treated: bool       # assigned at random, whether or not the message was opened
    left: bool          # outcome inside the label window

def rate(rows: list[Row]) -> float:
    return sum(r.left for r in rows) / len(rows) if rows else float("nan")

def uplift_by_decile(rows: list[Row], value: float = 600.0, cost: float = 40.0) -> list[dict]:
    ranked = sorted(rows, key=lambda r: r.score, reverse=True)
    n = len(ranked)
    out = []
    for d in range(10):
        part = ranked[d * n // 10:(d + 1) * n // 10]
        t = [r for r in part if r.treated]
        c = [r for r in part if not r.treated]
        leave_t, leave_c = rate(t), rate(c)
        out.append({
            "decile": d + 1,
            "treated": len(t), "control": len(c),
            "uplift": leave_c - leave_t,
            "value_per_contact": (leave_c - leave_t) * value - (1 - leave_t) * cost,
        })
    return out

def deciles_to_contact(report: list[dict], min_group: int = 1000) -> list[int]:
    """Contact only where the measured value is positive and both groups are large enough to mean something."""
    return [r["decile"] for r in report
            if min(r["treated"], r["control"]) >= min_group and r["value_per_contact"] > 0]`, note: 'Compare by assignment, not by who opened the message: openers differ from the rest anyway. Add confidence intervals before deciding; single deciles are noisy. A good model shows uplift falling from the first to the last decile.' }
  ]
});
