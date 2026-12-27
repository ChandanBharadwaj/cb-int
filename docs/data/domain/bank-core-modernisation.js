IA.register({
  track: 'domain',
  slug: 'bank-core-modernisation',
  title: 'Modernising the core',
  tagline: 'Everybody can name the target. The hard part is the years in between, when <b>two systems both know the balance and only one of them may be right</b>. Modernising a core is less about new technology than about moving the right to say “this is the balance” from one system to another, account by account, without the customer noticing.',
  tldr: {
    problem: 'Old cores persist because they work, and because everything else was built around them. Teams then plan a replacement as a software project: build, test, copy the data, switch. What fails is what nobody owned: the interest accrued up to the switch, the bank branch that posts by file, the second data centre that was never tested, the partner who still writes to the old side.',
    model: 'Put a <b>routing facade</b> and a <b>translation layer</b> in front of the old core. Publish its changes as <b>events</b> through an outbox or change data capture. Serve reads from copies. Then move capabilities and accounts in small waves, each with a <b>dual run</b>, a reconciliation to the cent and a known last point of return. At every phase one system is the <b>system of record</b> (SoR) for each thing, and the others are fed from it.',
    hook: 'Ask three questions of any plan: <b>who owns the balance today, how do we prove that both sides agree, and until what moment can we go back?</b>',
    facts: [
      { v: '£48.65m', l: 'total UK fines on TSB in December 2022 for its April 2018 core migration: £29.75m from the FCA and £18.9m from the PRA, both after a 30% settlement discount' },
      { v: '17 Jan 2025', l: 'EU: DORA applies. Banks must manage ICT risk, test, report incidents, keep a register of ICT providers and have exit strategies for critical ones' },
      { v: '31 Mar 2025', l: 'UK: end of the transition period. Firms must be able to keep important business services within their impact tolerances' }
    ]
  },
  intro: {
    what: 'What a core contains is explained in <a href="bank-core-platforms.html">Inside core banking platforms</a>, what sits around it in the <a href="bank-functional-map.html">Functional map</a>, and why a ledger never edits a booked posting in <a href="bank-accounts-ledger.html">Accounts &amp; ledgers</a>. This page is about <b>change</b>: why old cores survive, which options a bank has, how old and new live side by side, how accounts move, and how regulators judge the result. General methods for shadow calculation and waves are also in <a href="tel-data-migration-ai.html">Customer data &amp; migrations</a>; here the object is money, so the last cent and the last posting count.',
    analogy: { icon: '🌉', title: 'Replacing a bridge that carries traffic', text: 'You do not close the only bridge for three years, and you do not blow it up on a Sunday hoping that the new one holds on Monday. You build signs that can send each car left or right (the facade), put the new bridge next to the old one, drive test lorries over it, then send one lane, then the next. Each car is always on exactly one bridge. The old bridge is removed only when the counters show that nobody uses it, and that includes the night train nobody had on the plan.' },
    steps: [
      { t: 'Find out what is really there', d: 'Inventory of products, interfaces, batch jobs, files, reports and manual steps. Logs show what is used, not only what is documented. Count accounts per product: a long tail of tiny old products is normal.' },
      { t: 'Put a facade in front', d: 'All channels call one stable API. Behind it an <b>anti-corruption layer</b> translates between the clean model and old codes. Nothing has moved yet, but every caller is now under control.' },
      { t: 'Publish what the old core does', d: '<b>CDC</b> reads the database log, or the core writes an <b>outbox</b> row in the same transaction as the posting. Events feed an event backbone, analytics and read models.' },
      { t: 'Take reads away', d: 'Balances and history for app, search and call centre come from a <b>read model</b> (often called an operational data store, ODS). The old core gets quieter. It is still the system of record.' },
      { t: 'Hollow out functions', d: 'Product catalogue, pricing, limits, payments, statements or customer data move out one at a time. For each one the ownership is handed over formally, with a date.' },
      { t: 'Run both and compare', d: 'The new core calculates balances, interest and fees for real accounts in shadow. Every difference is explained or fixed. Nobody outside sees these numbers.' },
      { t: 'Move accounts in waves', d: 'Staff, then simple products, then difficult ones. Short freeze, carry balance, accrued interest, holds and mandates, reconcile, switch the route, watch the first interest run and the first statement.' },
      { t: 'Retire, really', d: 'Archive with retention rules, cut the last interface, stop the jobs, end the licence. Without this step the bank pays for two cores and gets the benefit of neither.' }
    ],
    widget: 'bank-core-modernisation-intro',
    terms: [
      ['system of record (SoR)', 'The one system whose value counts when two systems disagree. Defined per capability and per account, never “for the project”.'],
      ['anti-corruption layer', 'A translation layer that keeps the old system’s codes and quirks out of the new model.'],
      ['routing facade', 'One API in front of both cores. It looks up where an account lives and sends the call there.'],
      ['hollow the core', 'Taking functions out of the old core until mainly the ledger is left. The rest can then be replaced or kept.'],
      ['CDC', 'Change data capture: reading committed changes from the database log and publishing them.'],
      ['transactional outbox', 'A table that receives the event in the same database transaction as the business change. A relay publishes it later.'],
      ['dual write', 'An application writes to two systems itself. There is no common transaction, so they drift apart.'],
      ['shadow ledger', 'The new core’s books for accounts it does not own yet. Used only for comparison.'],
      ['cut-over', 'The moment when ownership moves for a defined set of accounts.'],
      ['impact tolerance', 'UK term: the longest disruption of an important business service that the firm may accept, usually a time.'],
      ['RTO / RPO', 'Recovery time objective: how long until service is back. Recovery point objective: how much data may be lost, measured in time. For a ledger the target RPO is normally zero.'],
      ['COMP-3', 'Packed decimal in COBOL: two digits per byte, sign in the last half byte. Exact, like <code>BigDecimal</code>.']
    ]
  },
  visual: {
    title: 'Migration journey simulator',
    caption: 'Choose an approach and, for the progressive one, a wave size. Then step through the journey for two million accounts. The table shows <b>who is system of record</b> for each capability at that moment. The figures below show how many accounts are exposed, how many get a wrong result, what it costs and whether you can go back. Press “What if it fails here?” at any step. All rates, months and costs are invented for teaching: 0.40% wrong in the first group, falling by 40% with every further wave as causes are fixed.'
  },
  extras: [
    { id: 'bank-core-modernisation-outbox', title: 'Dual write against outbox', label: 'Outbox', caption: 'Four deposits are booked in the old core and must reach the new side. Pick how the change travels and which fault happens, then compare the two totals.' }
  ],
  gotchas: [
    { trap: 'Writing to both cores to keep them in step', why: 'The service commits in one system and crashes before the other. Or the second refuses, and the first has already told the customer “done”. Retries arrive in a different order. After a month nobody knows which balance is right.', fix: 'One write, to the owner. The owner records an outbox row in the same transaction, or CDC reads its log. The other side is a consumer that ignores duplicates and checks the order. Mechanics in <a href="../kafka/outbox-cdc-debezium.html">Outbox, CDC &amp; Debezium</a>.' },
    { trap: 'Declaring “the new core is master from now on”', why: 'For which accounts, and for what? During coexistence the product catalogue may belong to the new side, the savings balance to the old one, and the customer’s address to neither.', fix: 'Keep a table: capability × account group × owner × valid from. Let the facade read it. Let each core <b>refuse</b> writes for accounts it does not own, so that a stale cache cannot do damage.' },
    { trap: 'Migrating the balance and forgetting what is attached to it', why: 'Interest accrued since the last capitalisation, holds from card payments, standing orders, blocked amounts, court orders, tax flags, rate history for back-valued corrections, and postings that arrive tomorrow with yesterday’s value date.', fix: 'Define an <b>account passport</b>: every field that affects money or permission, with source, target and check. Carry accrued interest as an explicit amount at full precision, and define which core accrues the cut-over day.' },
    { trap: 'Treating every difference as a defect of the new core', why: 'Sometimes the old core is wrong and has been for twenty years: rounding every day, an old rate table, an exception for one branch. Copying the error is a decision, and so is correcting it.', fix: 'Classify differences: equal, rounding rule, approved change, old core wrong, new core wrong, unexplained. Product, finance and legal decide the fourth class, because customers may be owed money.' },
    { trap: 'Assuming that you can roll back after the weekend', why: 'Once customers have paid, been paid and seen interest on the new core, the old copy is out of date. Restoring it would erase real payments.', fix: 'Write the last point of return into the plan. Before it: switch the route back and replay the few postings. To extend it, feed the old core <b>from the new one</b> for a while (reverse sync) and test that path too. After it: fix forward, with staff and money ready.' },
    { trap: 'Testing the functions and not the machine', why: 'All product tests are green on one data centre at a tenth of the load. On Monday, real customers log in at the same time, on two centres with different settings.', fix: 'Test the production platform itself: full volume, peak login after an outage, both sites active, failover, month-end batch, and the operators’ runbook. Compare the configuration of the sites by machine.' },
    { trap: 'Splitting the ledger into microservices because it is modern', why: 'A transfer debits one account and credits another. If these live in two services, a simple database transaction becomes a saga with compensation, and the balance sheet does not balance in between.', fix: 'Keep the posting engine as one consistent unit, often a modular monolith with a strong database. Split where the business tolerates delay: notifications, statements, analytics, onboarding.' },
    { trap: 'Trusting AI translation of COBOL because it compiles', why: 'The generated Java looks clean. The rule that mattered was in a copybook, a sort step of the batch job, or a value that an operator types at year end. Rounding and truncation differ silently.', fix: 'Use models to explain, map dependencies and draft tests. Accept a rule only when a replay of real inputs gives the same cents. Keep the source line next to each extracted rule so that a person can check it.' },
    { trap: 'Leaving the old core alive “for a few products”', why: 'The last 2% of accounts carry the strangest products. The project loses its budget, and the bank keeps the licence, the skills problem and the nightly batch for ever.', fix: 'Rationalise before moving: close, convert or sell the tail. Put the switch-off date and its savings into the business case, and report the number of remaining interfaces every month.' }
  ],
  scenarios: [
    { title: 'TSB, April 2018: the data arrived and the platform failed', symptom: 'Over the weekend of 20 to 22 April 2018 a UK bank moved its customers from an older platform to a new one, designed, built and later operated by a technology company of its parent group. Customers were then locked out or saw errors in app, online, phone and branch services. The bank recorded 225,492 complaints between 22 April 2018 and 7 April 2019, paid £32,705,762 in redress over that period, and was not back to normal business until 10 December 2018.', diagnose: 'According to the regulators’ final notices of December 2022, the data itself was migrated, but the platform had technical failures. The notices criticise how the programme was organised and controlled, and how the outsourcing to the group company and its sub-suppliers was managed. Early trial migrations had shown problems, and the supplier’s ability to deliver was not assessed again.', cause: 'An independent review paid for by the bank (published in November 2019, with parts of it disputed by the bank’s board) described a move of nearly everything at once, two data centres that were not configured identically, and load tests that had not covered both of them.', fix: 'The regulators fined the bank £48.65m, and in April 2023 the PRA fined its former chief information officer £81,620 personally. Lessons that transfer: move in small groups, prove the <b>platform</b> and not only the data, make go-live a decision with evidence and the right to say no, and treat a group company like any other supplier.' },
    { title: 'Interest is paid twice for one day', symptom: 'After wave 2, finance finds that savings interest is 0.82 too high on an account with 10,000 at 3%, and the same pattern on 90,000 other accounts.', diagnose: 'The difference is exactly one day: 10,000 × 3% ÷ 365 = 0.82.', cause: 'The old core accrued day 12 in its evening run, then handed over. The new core started with the opening balance of day 12 and accrued it as well.', fix: 'State the rule in one sentence and test it: “the old core accrues up to and including the last closed day, the new core starts with the next one”. Carry the accrued amount and the date it covers as two separate fields. Reject an account at load if the two do not fit.', fixCode: `-- load gate: accrued-through date must be the day before the new core takes over
SELECT p.account_id, p.accrued_through, w.first_new_day
FROM   account_passport p JOIN wave w USING (wave_id)
WHERE  p.accrued_through <> w.first_new_day - 1
   OR  p.accrued_interest IS NULL;      -- any row blocks the wave`, lang: 'sql' },
    { title: 'A payment lands on the wrong side at 23:58', symptom: 'On the evening of a wave 212 incoming payments are rejected with “account closed”.', cause: 'The payment engine had cached the routes at 18:00. At 22:00 the accounts moved and the old core closed them. Instant payments kept arriving, because that rail never pauses.', fix: 'The old core does not say “closed” but “moved”, with the new owner. The facade then refreshes and retries with the same payment reference. During the freeze, incoming payments are accepted and queued against a suspense account, so that the sender gets no false rejection. See <a href="bank-payments.html">Payments</a> for time limits and finality.' },
    { title: 'The cloud region is gone and so is the exit plan', symptom: 'A disruption at the provider takes down the login of the new digital bank for hours. The core itself runs in two zones and is healthy.', cause: 'The recovery test had covered the ledger. It had not covered identity, secrets, DNS and the container registry, which all depended on one region. In October 2025 a fault in one large provider’s US region showed the pattern: an automation error emptied a DNS record, many dependent services stopped, and customers of UK banks reported problems too.', fix: 'Map the <b>business service</b>, not the server: everything needed so that a customer can pay. Remove shared single points, or decide consciously to accept them. Test with the dependency switched off. Under DORA and the UK rules, the plan for leaving a provider must be realistic for critical functions, which includes data export, skills and time.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'An account holds 10,000 at 3% (actual days over 365). In a 30-day month the old core accrues 12 days, then the account moves. The program prints the month’s interest for three designs: accrued amount carried over, accrued amount forgotten, and the cut-over day counted by both cores.', code: `import java.math.*;

public class Main {
    static final BigDecimal DAILY = new BigDecimal("10000").multiply(new BigDecimal("0.03"))
        .divide(new BigDecimal("365"), 10, RoundingMode.HALF_UP);
    static BigDecimal days(int n) { return DAILY.multiply(BigDecimal.valueOf(n)); }
    static String money(BigDecimal x) { return x.setScale(2, RoundingMode.HALF_UP).toPlainString(); }

    public static void main(String[] a) {
        int month = 30, oldDays = 12;                       // old core accrued days 1 to 12
        BigDecimal carried  = days(oldDays).add(days(month - oldDays));
        BigDecimal dropped  = days(month - oldDays);        // accrued amount not migrated
        BigDecimal bothCore = days(oldDays).add(days(month - oldDays + 1)); // day 12 counted twice
        System.out.println(money(carried) + " " + money(dropped) + " " + money(bothCore));
    }
}`, options: ['24.66 24.66 24.66', '24.66 14.79 25.48', '24.60 14.76 25.42', '25.00 15.00 25.83'], answer: 1, run: true, expect: '24.66 14.79 25.48', explain: 'One day is 0.8219. Thirty days give <b>24.66</b>. Forgetting the first twelve days costs the customer 9.86 (rounded figures differ by 9.87). Counting day 12 twice gives 0.82 too much. The totals of a wave can still look plausible, which is why interest is checked per account with the day count as a separate field.' },
    { kind: 'predict', q: 'Four deposits go to the old core. In the dual-write design the process crashes after the commit of no. 2, and the commit of no. 4 fails after its message was sent. The outbox relay delivers one message twice. What are the old total, the dual-write copy and the outbox copy?', code: `import java.util.*;

public class Main {
    record Deposit(int id, int amount) {}

    public static void main(String[] a) {
        List<Deposit> work = List.of(new Deposit(1, 100), new Deposit(2, 200), new Deposit(3, 300), new Deposit(4, 400));
        int oldCore = 0, dualCopy = 0;
        List<Deposit> outbox = new ArrayList<>();
        for (Deposit d : work) {
            boolean committed = d.id() != 4;                 // no. 4: message sent first, then the commit fails
            boolean published = d.id() != 2;                 // no. 2: commit works, crash before the message
            if (committed) { oldCore += d.amount(); outbox.add(d); }   // same database transaction
            if (published) dualCopy += d.amount();
        }
        List<Deposit> delivered = new ArrayList<>(outbox);
        delivered.add(outbox.get(1));                        // the relay retries: at least once
        Set<Integer> seen = new HashSet<>();
        int outboxCopy = 0;
        for (Deposit d : delivered) if (seen.add(d.id())) outboxCopy += d.amount();
        System.out.println(oldCore + " " + dualCopy + " " + outboxCopy);
    }
}`, options: ['600 600 600', '600 800 800', '1000 800 600', '600 800 600'], answer: 3, run: true, expect: '600 800 600', explain: 'The dual-write copy misses 200 that exist and contains 400 that do not. The outbox can only publish what was committed, and it cannot forget it. The price is that a message may come twice, so the consumer remembers ids.' },
    { kind: 'predict', q: 'Every component is available 99.9% of the time and fails independently. A balance change needs facade, translation layer, new core and old core. What is the availability of the chain and the downtime in a 30-day month, and what changes if the old core is taken out of the synchronous path?', code: `import java.math.*;

public class Main {
    static final MathContext MC = new MathContext(20);
    public static void main(String[] a) {
        BigDecimal each = new BigDecimal("0.999");
        // facade, translation layer, new core and old core must all answer
        BigDecimal chain = each.pow(4, MC);
        // same chain, but the old core is fed by a queue that accepts work while the core is down
        BigDecimal shorter = each.pow(3, MC);
        System.out.println(pct(chain) + " " + minutes(chain) + " | " + pct(shorter) + " " + minutes(shorter));
    }
    static String pct(BigDecimal x) { return x.movePointRight(2).setScale(2, RoundingMode.HALF_UP) + "%"; }
    static String minutes(BigDecimal x) {
        return BigDecimal.ONE.subtract(x).multiply(BigDecimal.valueOf(30 * 24 * 60)).setScale(1, RoundingMode.HALF_UP) + "min";
    }
}`, options: ['99.60% 172.5min | 99.70% 129.5min', '99.90% 43.2min | 99.90% 43.2min', '99.60% 17.3min | 99.70% 13.0min', '96.00% 1728.0min | 97.00% 1296.0min'], answer: 0, run: true, expect: '99.60% 172.5min | 99.70% 129.5min', explain: 'Wrapping makes the service <b>less</b> available at first: 173 minutes instead of 43. So the coexistence layer must be better than what it wraps, and anything that can wait should wait in a queue. Real failures are also not independent, for example when all four share one identity service.' },
    { kind: 'predict', q: 'Change events reach the new side out of order, and one is missing. The naive consumer overwrites, the guarded one compares versions and looks for gaps. What is printed?', code: `import java.util.*;

public class Main {
    record Change(String account, long version, int balance) {}

    public static void main(String[] a) {
        List<Change> topic = List.of(new Change("A", 1, 100), new Change("A", 3, 250), new Change("A", 2, 180),
            new Change("B", 1, 500), new Change("B", 3, 420));
        Map<String, Integer> naive = new TreeMap<>();
        Map<String, Change> guarded = new TreeMap<>();
        Map<String, Integer> received = new HashMap<>();
        for (Change c : topic) {
            naive.put(c.account(), c.balance());
            guarded.merge(c.account(), c, (have, in) -> in.version() > have.version() ? in : have);
            received.merge(c.account(), 1, Integer::sum);
        }
        List<String> gaps = new ArrayList<>();
        guarded.forEach((k, c) -> { if (received.get(k) < c.version()) gaps.add(k); });
        System.out.println(naive.get("A") + " " + guarded.get("A").balance() + " gaps=" + gaps);
    }
}`, options: ['250 250 gaps=[]', '180 180 gaps=[A, B]', '180 250 gaps=[B]', '250 180 gaps=[A]'], answer: 2, run: true, expect: '180 250 gaps=[B]', explain: 'The naive copy of A goes back to an older balance. The version per account protects it. B shows the second duty: version 2 never came. The balance is right because the event carries the new state, but a posting is missing from the history. A gap is an alarm, not a detail.' },
    { kind: 'concept', q: 'The savings product moves in waves. At 14:00 on a normal Tuesday during coexistence, which system is the system of record for the balance of savings account 4711?', options: ['The new core, because it is the target', 'The old core until the project ends', 'Whichever the ownership table names for account 4711 at that moment', 'Both, they are synchronised'], answer: 2, explain: 'Ownership is data with a date, per account. “Both” is the answer that leads to dual writes. The copy on the other side may be seconds old and is good for display or comparison, not for deciding whether a payment is covered.' },
    { kind: 'concept', q: 'A bank wants to launch a new digital savings product in eight months. Its old core serves 6 million customers. What does a separate new bank platform (a “speedboat”) solve, and what does it not?', options: ['It solves everything, customers simply move later', 'It gives a fast start on clean technology, but the old core, its cost and its customers remain, and a second platform has to be run and later joined', 'It is cheaper than all other options', 'It removes the need for regulatory approval'], answer: 1, explain: 'Greenfield is a good way to learn and to launch. It becomes a trap when nobody has decided how the first bank gets there. The question for the board is: what must be true before existing customers move?' },
    { kind: 'concept', q: 'In the shadow run 99.2% of accounts match. Of the rest, almost all differ by 0.01 to 0.31 at year end, always in favour of one side. What is the best next step?', options: ['Accept, the amounts are tiny', 'Add a tolerance of 0.50', 'Find the rule: probably one core rounds the accrual daily and the other keeps full precision; then decide which rule the contract promises', 'Blame timing'], answer: 2, explain: 'A systematic direction means a rule, not noise. Example: 1,234.56 at 1.75% gives 21.60 a year at full precision, but 365 × 0.06 = 21.90 if every day is rounded. A wide tolerance would hide this and also hide real errors of the same size.' },
    { kind: 'scenario', q: 'It is Sunday 16:00. The data is reconciled to the cent, but the load test on the second data centre was cut for lack of time. Marketing has announced Monday. What do you recommend?', options: ['Go live: the data is right', 'Go live and test on Monday night', 'Go live with one data centre and mention it in the report', 'Do not go live: the evidence for the platform is missing, use the prepared way back and the prepared customer message'], answer: 3, explain: 'Correct data on an unproven platform is the pattern of the best-known public failure. A no-go is only possible if it was prepared: criteria agreed before, a person entitled to say no, and a tested way back. An announcement is not a criterion.' }
  ],
  interview: [
    { q: 'Why do banks still run cores that are thirty or forty years old?', a: '<p>Because they are correct and fast at the main job, posting money, and because the risk of change is visible while the cost of waiting is spread out. What hurts is specific:</p><ul><li><b>Batch window</b>: interest, fees and statements run at night. With instant payments there is no night.</li><li><b>Coupling</b>: product rules live inside the posting code, so a new savings product takes months.</li><li><b>Skills</b>: few people know both the language and the bank’s own rules.</li><li><b>Cost</b>: licences and capacity are priced by a peak that lasts one hour.</li><li><b>Trapped data</b>: analytics gets yesterday’s file.</li></ul><p>“It is COBOL” is not on this list. The language is seldom the problem.</p>', lvl: 'core' },
    { q: 'Which options does a bank have, and how do you choose?', a: '<ul><li><b>Rehost</b>: same code on other hardware or an emulator. Cheap exit from a data centre, no business change.</li><li><b>Replatform</b>: same logic on another database or runtime.</li><li><b>Refactor or convert</b>: COBOL to Java, by tool or by hand. New language, old design.</li><li><b>Wrap</b>: APIs in front. Fast, and useful as a first step, but the batch stays.</li><li><b>Hollow out</b>: move functions out until the ledger is left. Benefits early, long coexistence.</li><li><b>Replace</b>: package or new build. Largest effect and largest risk.</li><li><b>Greenfield</b>: a second bank next to the first.</li></ul><p>I choose per capability by pain and by difference to the market. Pricing may be worth building; a loan ledger may be worth buying; an archive needs neither. Most real programmes mix three of these.</p>', lvl: 'core' },
    { q: 'Describe a progressive modernisation from the first week to switch-off.', a: 'Facade and translation layer first, so that all callers go through one door. Then CDC or an outbox, so that changes become events. Then read models that take queries off the old core. Then functions with few dependencies move out. In parallel the new core calculates in shadow. Then accounts move in waves, simple ones first, each with a gate: reconciliation, performance, operations, customer service ready. At the end the old core has no writes, then no reads, then it is archived and switched off. After each stage the bank could stop and would still be better off. That is the main advantage over one big switch.', fu: 'What is the weakness? Time and money. Coexistence layers are real systems with their own faults, and two cores are paid for. If waves are too small, the parallel phase lasts for years.', lvl: 'core' },
    { q: 'Who is the system of record in each phase?', a: '<ul><li><b>Facade only</b>: old core for everything.</li><li><b>Events and read models</b>: old core. The read model is a copy with a stated age.</li><li><b>Product engine moved</b>: the new catalogue for product terms, the old core for balances.</li><li><b>Shadow run</b>: old core. The new ledger’s numbers have no legal meaning.</li><li><b>Waves</b>: per account. Table <code>account_home</code> decides, with a date and a version. After the move the old core is fed from the new one, if at all.</li><li><b>After the last wave</b>: new core. The old one is an archive.</li></ul><p>The general ledger needs care: during waves two sub-ledgers feed it, and finance needs the split every day.</p>', lvl: 'deep' },
    { q: 'How do CDC and a transactional outbox differ, and when do you use which?', a: 'Both avoid the dual write by making the owner’s commit the only truth. <b>CDC</b> reads the database log, so the old application need not change. The events look like tables: “row 88 changed”, not “interest was capitalised”. A translation step has to rebuild the meaning, sometimes from several tables. The <b>outbox</b> is written by the application in the same transaction and carries a business event with id and version. It needs a code change. So: CDC for the old core, outbox for new services. Consumers in both cases must handle duplicates, order per account and gaps.', fu: 'What about batch updates? A nightly run may change millions of rows in minutes. Plan the lag, or publish one event “batch finished” and refresh read models in bulk.', lvl: 'deep' },
    { q: 'How do you cut over interest correctly?', a: 'Accrual is a value that exists between two capitalisations. I define: accrual through day D belongs to the old core, from D+1 to the new one. I migrate the accrued amount at full precision, the date it covers, the rate with its validity, the day-count convention and the tax status. Then I let both cores calculate at least one full interest period in shadow, including a rate change and a back-valued posting. If possible I cut over just after capitalisation, when the accrued amount is zero. That removes one source of error for savings, but not every product capitalises on the same day.', lvl: 'deep' },
    { q: 'What do you reconcile, and what is the gate?', a: '<p>Four levels: <b>count</b> (accounts, mandates, holds), <b>sum</b> per product and currency against the general ledger, <b>per account</b> (balance, accrued interest, available amount, limit, status), and <b>behaviour</b> (the next interest run, the next statement, the next standing order). The first two are fast but netting hides errors: +25 on one account and −25 on another sum to zero.</p><p>The gate counts unexplained differences per account and the largest single one. For balances the only acceptable number of unexplained differences is zero. For rounding the class must be named and approved. Evidence is stored, since auditors and regulators ask later.</p>', lvl: 'core' },
    { q: 'What do you do with old products and dormant accounts?', a: 'First count. Typically a small part of the products holds nearly all accounts. For each old product there are three ways: rebuild it as closed to new business, convert it with notice under contract and consumer law, or end it. Dormant accounts are not empty of duties. They need owner tracing, limits against fraud, and in many countries a transfer to a state fund or a register after some years; the period depends on the country. Moving them last keeps early waves simple. Leaving them behind keeps the old core alive.', lvl: 'core' },
    { q: 'Mainframe: what stays, and what does AI change?', a: '<p>A typical stack is COBOL programs, <b>CICS</b> for online transactions, <b>DB2</b> or older stores for data, and job control for the night batch. What is good about it: high volume, strong consistency and exact decimals. A <code>PIC S9(7)V99 COMP-3</code> field is five bytes and never has a binary rounding error. Many banks keep a smaller ledger there on purpose.</p><p><b>AI-assisted code understanding</b> is in use: explain programs, draw call graphs, draft documentation and tests. The evidence is mostly from vendors and consultancies, plus trade press. I found no independent accuracy benchmark for banks. One bank’s case reported in the press mentions inconsistent results and engineers accepting about 70% of outputs unchecked. So: a good reading aid, a weak authority. Proof comes from replaying real inputs.</p>', lvl: 'deep' },
    { q: 'Modular monolith or microservices for a new core in Java and Spring?', a: 'For the ledger I start with a <b>modular monolith</b>: modules for party, product, account, posting and interest with enforced boundaries, one Postgres transaction for a journal entry, an outbox table, and Kafka for everything outside. Separate services make sense where load, release rhythm or failure must be separate: payments gateways, notifications, statements, onboarding. <b>Distributed SQL</b> helps when one primary node is not enough or several regions must write; it costs latency on every commit and retry logic in the code (<a href="../sql/distributed-sql.html">Distributed SQL</a>). On Kubernetes the stateless parts are easy; the state needs a tested failover. Trace ids must follow the business reference from the API to the posting to the event.', fu: 'How do you scale hot accounts, such as a settlement account hit by every payment? Split it into sub-accounts, or book in groups, and add them up for reporting.', lvl: 'deep' },
    { q: 'What does DORA ask, and what are critical third parties?', a: '<p>The EU’s Digital Operational Resilience Act has applied since <b>17 January 2025</b>. It covers ICT risk management, incident reporting, resilience testing (including threat-led penetration tests for significant firms), third-party risk with a register of information and required contract terms, and exit strategies for services that support critical functions.</p><p>The European supervisory authorities also <b>designate critical ICT providers</b> and oversee them directly. The first list of 19 came on 18 November 2025. The second, on 16 December 2026, again has 19, with two legal entities replaced for 2027. It includes large cloud providers and others. Oversight of the provider does not take responsibility from the bank.</p>', lvl: 'deep' },
    { q: 'And the UK rules?', a: 'Firms identify <b>important business services</b>, such as “a customer can make a payment”, set an <b>impact tolerance</b> for each, map what the service needs, and test severe but plausible scenarios. The transition ended on <b>31 March 2025</b>. Common rules on reporting incidents and important third parties apply from 18 March 2027. The UK has its own regime for critical third parties since January 2025. The Treasury named the first four cloud and technology companies with effect from 13 July 2026 and five more, among them market-data, payments and software firms, from 23 November 2026. The difference to classic disaster recovery: the question is not “is the server back?” but “can the customer pay again within the tolerance, by whatever means?”', lvl: 'deep' },
    { q: 'RTO, RPO, active-active: how do you design recovery for a ledger?', a: 'RPO first: no confirmed posting may be lost, so commits are replicated synchronously to a second place before the customer sees “done”. That adds the round trip to each commit and limits the distance. RTO comes from the impact tolerance, minus detection and decision time. <b>Active-active</b> for the application is common. For the ledger itself it is simplest when each account has one home at a time, so that two sites never accept writes for the same account. Then test: fail one site at full load, and compare configurations. A backup that shares credentials with production does not help against ransomware, so one copy must be isolated and unchangeable.', lvl: 'deep' },
    { q: 'What is concentration risk in the cloud, and is multi-cloud the answer?', a: 'Many banks and their suppliers depend on the same few providers, so one fault hits many at once. Inside one bank it can be hidden: five software vendors on the same region. Running a ledger actively on two clouds is expensive and reduces both to the common minimum. More usual: two or more regions with one provider, no single-region dependencies, data export tested, containers and open protocols where they cost little, a minimum service on a second path (for example card stand-in and cash), and an exit plan with a duration and a price. The honest sentence is that exit from a core platform takes months to years. The plan has to show how the bank stays stable during that time.', lvl: 'deep' },
    { q: 'How do you test a core before it owns real money?', a: '<ul><li><b>Parity</b>: same input, compare every posting and balance.</li><li><b>Replay</b>: months of real transactions, including month end, year end, leap day, rate changes and corrections, with personal data protected.</li><li><b>Properties</b>: debits equal credits, no balance without postings, interest never depends on the order of same-day postings.</li><li><b>EOD</b>: the end-of-day run at full volume, interrupted in the middle and restarted.</li><li><b>Load</b>: payday, plus the rush after an outage.</li><li><b>Chaos</b>: kill a site, slow a dependency, lose the broker, deliver twice.</li><li><b>Rehearsal</b>: the cut-over with a clock, at least twice, including the way back.</li></ul>', lvl: 'core' },
    { q: 'What do you tell customers and staff?', a: 'Only what they need, early enough: what changes (app, account number, card, statement layout), what does not, when service pauses, and how to recognise a genuine message. A migration is a holiday for fraudsters, so no links that ask for login data. Avoid salary days, tax dates and long weekends without support staff. Train the call centre on the new screens before the wave, plan for several times the normal calls, and prepare the “it did not work” message together with the good one. Vulnerable customers and business payrolls get their own check.', lvl: 'core' },
    { q: 'Where do the rules and cases on this page come from?', a: '<p>Checked in December 2026 through <b>web-search extracts only</b>. The regulators’ sites could not be opened from my environment, so confirm the wording at the source.</p><ul><li><b>Regulators on TSB</b>: <a href="https://www.fca.org.uk/news/press-releases/tsb-fined-48m-operational-resilience-failings" target="_blank" rel="noopener">FCA release, 20 December 2022</a>, <a href="https://www.bankofengland.co.uk/-/media/boe/files/prudential-regulation/regulatory-action/final-notice-from-pra-to-tsb-bank.pdf" target="_blank" rel="noopener">PRA final notice</a>, <a href="https://www.bankofengland.co.uk/news/2023/april/pra-fines-former-cio-of-tsb-bank-plc-for-breach-of-pra-senior-manager-conduct-rules" target="_blank" rel="noopener">PRA on the former CIO, April 2023</a>. Independent review: <a href="https://www.tsb.co.uk/news-releases/slaughter-and-may/" target="_blank" rel="noopener">TSB on the Slaughter and May report</a> and <a href="https://www.datacenterdynamics.com/en/news/major-tsb-banking-outage-be-blamed-failure-test-data-center-ahead-it-migration/" target="_blank" rel="noopener">trade press on the data centre finding</a>.</li><li><b>DORA</b>: ESAs on the <a href="https://www.esma.europa.eu/press-news/esma-news/european-supervisory-authorities-designate-critical-ict-third-party-providers" target="_blank" rel="noopener">first list, November 2025</a> and the <a href="https://eba.europa.eu/publications-and-media/press-releases/eba-eiopa-and-esma-designate-19-ict-third-party-providers-critical-based-their-2026-dora-designation" target="_blank" rel="noopener">second list, December 2026</a>.</li><li><b>UK</b>: <a href="https://www.fca.org.uk/firms/operational-resilience" target="_blank" rel="noopener">FCA on operational resilience</a>, <a href="https://www.fca.org.uk/publications/policy-statements/ps26-2-operational-incident-third-party-reporting" target="_blank" rel="noopener">PS26/2 on incident reporting</a>, Treasury on the <a href="https://www.gov.uk/government/news/uk-financial-system-strengthened-with-new-safeguards-for-major-technology-providers" target="_blank" rel="noopener">first four</a> and <a href="https://www.gov.uk/government/news/five-further-critical-third-parties-designated" target="_blank" rel="noopener">five further critical third parties</a>.</li><li><b>AI and COBOL</b> (trade press): <a href="https://www.itpro.com/uk/it-infrastructure/can-ai-really-kill-the-mainframe-the-costly-promise-of-automated-modernization" target="_blank" rel="noopener">ITPro, 2026</a>.</li><li><b>Cloud fault of October 2025</b> (trade press on the provider’s report): <a href="https://www.infoq.com/news/2025/11/aws-dynamodb-outage-postmortem" target="_blank" rel="noopener">InfoQ</a>, <a href="https://www.itpro.com/infrastructure/live/amazon-web-services-outage-live-hundreds-of-apps-including-slack-mobile-carriers-banking-services-down" target="_blank" rel="noopener">ITPro on affected banks</a>.</li></ul><p>All account numbers, error rates, months and costs in the widgets and examples are invented for teaching.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Routing facade with ownership (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.*;

enum Home { OLD, NEW }
record Route(Home home, long epoch) {}                              // epoch rises with every change of owner
record Post(String reference, String accountId, BigDecimal amount) {}

sealed interface Result permits Booked, Moved, Refused {}
record Booked(String entryId) implements Result {}
record Moved(long currentEpoch) implements Result {}                // "I do not own this account any more"
record Refused(String reason) implements Result {}

interface Core { Result post(Post p, long epoch); }                 // both cores check the epoch themselves
interface Routes { Route current(String accountId); Route refresh(String accountId); }

final class PostingFacade {
    private final Routes routes; private final Map<Home, Core> cores;
    PostingFacade(Routes routes, Map<Home, Core> cores) { this.routes = routes; this.cores = cores; }

    Result post(Post p) {
        Route r = routes.current(p.accountId());                    // may come from a cache
        for (int attempt = 0; attempt < 2; attempt++) {
            Result result = cores.get(r.home()).post(p, r.epoch()); // same reference on every attempt
            if (!(result instanceof Moved)) return result;
            r = routes.refresh(p.accountId());                      // read the owner table, not the cache
        }
        return new Refused("ROUTE_UNSTABLE");                       // a wave is moving it now: caller queues it
    }
}

/** Anti-corruption layer: old codes stop here. The rest of the bank never sees "07". */
final class OldCoreTranslator {
    private static final Map<String, String> STATUS = Map.of("01", "ACTIVE", "07", "DORMANT", "09", "BLOCKED");
    static String status(String oldCode) {
        String s = STATUS.get(oldCode);
        if (s == null) throw new IllegalArgumentException("unknown status " + oldCode);  // never guess
        return s;
    }
    /** Old field PIC S9(7)V99 arrives as an integer number of cents. */
    static BigDecimal money(long cents) { return BigDecimal.valueOf(cents, 2); }
}`, note: 'The important part is that the core refuses a wrong owner. A facade alone cannot protect the ledger from a batch job that goes around it. The reference is the idempotency key, so a retry on the other core cannot book twice if the first attempt was refused.' },
    { title: 'Owner table, outbox and shadow reconciliation (Postgres)', lang: 'sql', code: `CREATE TABLE account_home (
  account_id bigint PRIMARY KEY, home text NOT NULL CHECK (home IN ('OLD','NEW')),
  epoch bigint NOT NULL DEFAULT 1, wave int, changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE posting (
  reference text PRIMARY KEY, account_id bigint NOT NULL REFERENCES account_home,
  amount numeric(18,2) NOT NULL CHECK (amount <> 0), value_date date NOT NULL
);
CREATE TABLE outbox (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, account_id bigint NOT NULL,
  event_type text NOT NULL, payload jsonb NOT NULL, published_at timestamptz
);

-- book in the NEW core: owner check, posting and event are one transaction
WITH owner AS (                                              -- the lock makes a wave wait for this posting
  SELECT account_id FROM account_home
  WHERE  account_id = 4711 AND home = 'NEW' AND epoch = 2 FOR SHARE
), booked AS (
  INSERT INTO posting SELECT 'pay-001', account_id, 125.00, DATE '2026-12-01' FROM owner
  ON CONFLICT (reference) DO NOTHING RETURNING *
)
INSERT INTO outbox (account_id, event_type, payload)
SELECT account_id, 'MoneyPosted', jsonb_build_object('ref', reference, 'amount', amount) FROM booked;
-- 0 rows: wrong owner or a repeated reference. The service looks which, it does not assume.

-- shadow run: one row per account and per core at close of business
CREATE TABLE eod_position (
  core text NOT NULL CHECK (core IN ('OLD','NEW')), business_date date NOT NULL, account_id bigint NOT NULL,
  product text NOT NULL, booked numeric(18,2) NOT NULL, accrued numeric(24,8) NOT NULL,
  PRIMARY KEY (core, business_date, account_id)
);

-- full join: an account that exists on one side only must appear as well
SELECT coalesce(o.product, n.product) AS product,
       count(*) FILTER (WHERE o.account_id IS NULL OR n.account_id IS NULL)            AS missing,
       count(*) FILTER (WHERE o.booked <> n.booked)                                    AS balance_diff,
       count(*) FILTER (WHERE round(o.accrued, 2) <> round(n.accrued, 2))              AS interest_diff,
       coalesce(max(abs(n.booked - o.booked)), 0)                                      AS worst,
       coalesce(sum(n.booked) - sum(o.booked), 0)                                      AS net
FROM      (SELECT * FROM eod_position WHERE core = 'OLD' AND business_date = DATE '2026-12-01') o
FULL JOIN (SELECT * FROM eod_position WHERE core = 'NEW' AND business_date = DATE '2026-12-01') n USING (account_id)
GROUP BY 1
ORDER BY 2 DESC, 1;`, note: 'Look at “worst” and the counts before “net”. A net of zero with balance_diff = 2 is the classic trap. Changing the owner is an UPDATE of account_home with epoch + 1, done after the last posting of the wave.' },
    { title: 'Copy consumer: duplicates, order, gaps (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.*;

/** One event per account version. The producer writes version n+1 in the same transaction as the change. */
record BalanceChanged(String accountId, long version, BigDecimal amount, BigDecimal newBalance) {}
record View(long version, BigDecimal balance) {}

final class BalanceProjection {
    private final Map<String, View> views = new HashMap<>();
    private final Map<String, NavigableMap<Long, BalanceChanged>> waiting = new HashMap<>();

    void on(BalanceChanged e) {
        View v = views.getOrDefault(e.accountId(), new View(0, BigDecimal.ZERO));
        if (e.version() <= v.version()) return;                                   // duplicate or old: ignore
        waiting.computeIfAbsent(e.accountId(), k -> new TreeMap<>()).put(e.version(), e);
        var queue = waiting.get(e.accountId());
        while (!queue.isEmpty() && queue.firstKey() == v.version() + 1) {         // apply only without a gap
            BalanceChanged next = queue.pollFirstEntry().getValue();
            BigDecimal expected = v.balance().add(next.amount());
            if (expected.compareTo(next.newBalance()) != 0)
                throw new IllegalStateException("break on " + next.accountId() + " at version " + next.version());
            v = new View(next.version(), next.newBalance());
        }
        views.put(e.accountId(), v);
    }
    Optional<View> view(String accountId) { return Optional.ofNullable(views.get(accountId)); }

    /** Accounts that wait for a missing version. More than a few seconds here is an alarm. */
    Set<String> gaps() {
        Set<String> g = new TreeSet<>();
        waiting.forEach((k, q) -> { if (!q.isEmpty()) g.add(k); });
        return g;
    }
}`, note: 'Each event carries the amount and the resulting balance, so the consumer checks the producer with every message: a continuous reconciliation for the price of one addition. In production the view and the version live in the same table and are updated in one transaction.' }
  ]
});
