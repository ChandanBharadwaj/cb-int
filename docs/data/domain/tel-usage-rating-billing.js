IA.register({
  track: 'domain',
  slug: 'tel-usage-rating-billing',
  title: 'Usage, rating & billing',
  tagline: 'The network emits <b>usage records</b>. <b>Mediation</b> cleans them, <b>rating</b> prices them against the plan, and <b>billing</b> adds recurring charges, discounts, instalments and taxes into one invoice per cycle. Prepaid does the same in <b>real time</b> against a balance. Every hand-off is a place where revenue can leak or a customer can be overcharged.',
  tldr: {
    problem: 'A bill looks like a simple sum. It is actually the output of a pipeline with billions of events a day, mid-cycle changes, promotions spread over 24 months and rules about what is charged in advance and what in arrears. Engineers who cannot explain proration or the difference between online and offline charging cannot debug the most common customer complaint: “my bill is wrong”.',
    model: 'Three kinds of charge. <b>Recurring</b> charges (the plan, add-ons, device instalments) are billed <em>in advance</em> for the coming cycle. <b>Usage</b> charges (overage, roaming, pay-per-use) are billed <em>in arrears</em> for the cycle just ended. <b>One-time</b> charges (activation fee, late fee) are billed once. A mid-cycle change is settled by <b>proration</b>: a credit for the unused part of what was billed in advance, and a partial charge for the new item. Prepaid replaces the invoice with a balance and a real-time <b>reserve → consume → settle</b> loop.',
    hook: 'To explain any bill, sort every line into recurring, usage, one-time, credit or tax, then ask for each: which <b>period</b> does it cover? The “wrong” first bill is almost always a partial month in arrears plus a full month in advance.',
    facts: [
      { v: 'advance / arrears', l: 'recurring charges are billed in advance for the next cycle; usage is billed in arrears for the cycle that just closed' },
      { v: 'Gy → CHF', l: 'real-time credit control uses the Diameter Gy interface to an online charging system in 4G; in 5G one converged charging function (CHF) handles online and offline charging' },
      { v: 'ASC 606 / IFRS 15', l: 'revenue from a device-plus-service bundle is allocated to each part in proportion to standalone selling prices, whatever the invoice shows' }
    ]
  },
  intro: {
    what: 'Charging and billing turn what happened on the network and what the customer agreed to into money owed. For <b>postpaid</b> customers the result is a monthly invoice and a receivable to collect. For <b>prepaid</b> customers the result is a balance that decreases as service is used. Modern stacks use one <b>convergent charging</b> system for both, but the two timing models remain.',
    analogy: { icon: '⚡', title: 'An electricity meter and two ways to pay', text: 'The meter readings are usage records. The tariff sheet is the rating plan. Most households get a monthly bill: a standing charge for the coming month plus last month’s consumption. Some have a prepayment meter: it checks the credit before letting power through and cuts off at zero. Same electricity, same tariff logic, two charging models.' },
    steps: [
      { t: 'Network records usage', d: 'Network functions write a record for each call, message and data session: who (IMSI, MSISDN), when, how much, where (serving network, cell), what kind (service, rating group). Called CDRs (call detail records) or charging data records. Long data sessions produce several partial records.' },
      { t: 'Mediation', d: 'Mediation collects records from many sources and formats, validates and <b>normalises</b> them, removes <b>duplicates</b>, <b>correlates</b> partial records of one session, <b>enriches</b> them with the subscriber and plan, and routes them to rating, wholesale, fraud and analytics.' },
      { t: 'Rating', d: 'Rating applies the price plan: is this covered by an allowance or unlimited? Does it count towards a threshold after which speed is reduced? Is it roaming, and in which zone? The output is a rated event with an amount, often zero, and updated counters.' },
      { t: 'Bill run', d: 'Customers are spread across <b>bill cycles</b> by day of month. For each cycle a bill run gathers recurring charges for the next period, rated usage for the past period, one-time charges, prorations, discounts, promotional credits, instalments, then taxes and fees, and produces an invoice.' },
      { t: 'Collect', d: 'The invoice is paid by autopay, card or bank transfer and the payment is allocated to open invoices. Unpaid balances enter <b>dunning</b>: reminders, payment arrangements, suspension, deactivation and finally write-off or sale of the debt. See <a href="bank-payments.html">Payments, clearing &amp; settlement</a> for the rails.' },
      { t: 'Assure', d: '<b>Revenue assurance</b> reconciles counts and amounts between each stage, looks for usage that was never billed and charges that should not exist, and feeds corrections back.' }
    ],
    widget: 'tel-usage-rating-billing-intro',
    terms: [
      ['CDR / xDR', 'Call or charging data record: one row of usage from a network element. xDR covers all event types.'],
      ['mediation', 'The layer between network and charging that collects, normalises, deduplicates, correlates and enriches records.'],
      ['rating', 'Pricing one usage event under the customer’s plan and updating allowances and counters.'],
      ['OCS', 'Online charging system: authorises usage in real time against a balance by granting quota.'],
      ['bill cycle', 'The recurring period a bill covers, identified by its closing day. Customers are spread over many cycles to level the load.'],
      ['proration', 'Charging or crediting a fraction of a recurring charge for a partial period.'],
      ['dunning', 'The staged process of chasing an overdue balance.'],
      ['revenue assurance', 'Controls that make sure all delivered service is billed correctly: nothing lost, nothing duplicated.']
    ]
  },
  visual: {
    title: 'Bill builder: see proration happen',
    caption: 'Choose a scenario: a new customer who joins part-way through a 30-day cycle, or an existing customer who changes plan mid-cycle. Set lines, plans, the day, autopay and a device. The itemised bill updates live and each line says which period it covers. Move the day slider and watch the partial charges change while the month-in-advance stays fixed.'
  },
  gotchas: [
    { trap: 'Expecting the first bill to equal the advertised price', why: 'A customer who joins on day 19 of a 30-day cycle is billed 12 days of the first partial cycle <b>plus</b> the full next cycle in advance, plus one-time charges and taxes. On a 60 plan: 60 × 12/30 = 24, plus 60 = 84 before anything else. Nothing is wrong, and it generates more care calls than any other bill.', fix: 'Show the periods on every line. Give the customer a first-bill estimate at the point of sale. Engineers: make the bill explainable from its line items alone.' },
    { trap: 'Using double for money or rounding in the wrong place', why: 'Proration produces repeating decimals: 55 × 17/30 = 31.1666… Rounding each line, each tax and each sub-total differently makes the invoice total disagree with the ledger by cents, across millions of bills.', fix: '<code>BigDecimal</code> with an explicit scale and <code>RoundingMode</code>. Decide once where rounding happens (per charge line is usual), store the rounded amount, and make totals the sum of stored lines.' },
    { trap: 'Deduplicating usage with the wrong key', why: 'Network elements resend files after failures, and long sessions legitimately produce several partial records with the same session id. A key that is too narrow double-bills; a key that is too wide drops real usage.', fix: 'Use the identity the network defines: source element + charging id + record sequence number (plus record type). Keep a duplicate store for longer than the latest possible re-delivery, including late roaming records.' },
    { trap: 'Rating against today’s plan instead of the plan at event time', why: 'Usage arrives late: minutes for home traffic, days for roaming. If the customer changed plan in between, rating with the current plan gives the wrong price.', fix: 'Resolve subscriber, plan and price version <b>as of the event timestamp</b>. All reference data used by rating must be effective-dated. See <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle &amp; identifiers</a>.' },
    { trap: 'Treating a promotional credit as a price cut', why: 'A “free phone” is usually a full-price instalment plan plus a matching monthly bill credit for 24 or 36 months. The credit stops when the line is cancelled or the plan no longer qualifies; the instalment balance does not.', fix: 'Model the instalment plan and the promotion as two schedules with their own conditions. On every plan change evaluate promotion eligibility and warn before the customer loses it. See <a href="ret-pricing-promotions.html">Pricing, promotions &amp; sales compensation</a>.' },
    { trap: 'Forgetting that “unlimited” still needs metering', why: 'Unlimited plans carry thresholds: after a set amount of data in a cycle, traffic may be deprioritised or hotspot speed reduced. Counters must be accurate and reset at the right moment even though the price is zero.', fix: 'Keep usage counters per subscriber and cycle in the charging system, publish threshold events to policy control and to notifications, and reset on the cycle boundary in the customer’s cycle, not at calendar month end.' },
    { trap: 'Confusing what is billed with what is revenue', why: 'The invoice may show a 0 device and a 50 plan. Accounting rules allocate the total contract price across device and service by standalone selling prices, so reported equipment and service revenue differ from the invoice lines.', fix: 'Send billing events to a revenue sub-ledger that applies the allocation. Do not derive reported revenue by summing invoice lines.' }
  ],
  scenarios: [
    { title: 'Roaming usage billed twice', symptom: 'After a holiday period, customers who travelled complain of doubled roaming charges. Revenue for roaming is 4% above forecast.', diagnose: 'Count rated roaming events grouped by visited network, charging id and sequence number. Any group with more than one row is a duplicate. Compare file names and control totals received from the clearing house.', cause: 'A roaming partner re-sent a batch of files with new file sequence numbers after correcting a header. Mediation’s duplicate check for that feed was on file name, not on record identity.', fix: 'Deduplicate at record level with a store that covers the full late-arrival window. Reverse the duplicates with adjustments on the next bill, proactively and with a message. Add a control: rated roaming volume per partner per day against the partner’s own totals.' },
    { title: 'Prepaid customers browsing for free', symptom: 'Balances of some prepaid customers stay flat while their data counters grow. It started after a core network software change.', cause: 'When the online charging system was slow to answer a credit request, the gateway was configured to <b>fail open</b>: continue the session without quota. A latency regression turned an occasional fallback into the normal path, and the offline records for those sessions were not fed back to charging.', fix: 'Decide failure handling deliberately: a short grace quota, then terminate, with every fail-open session producing a record that is charged afterwards. Alert on the ratio of sessions without granted quota. Fix the latency. Reconcile gateway volume against charged volume daily.' },
    { title: 'A bill cycle that produces negative invoices', symptom: 'One bill cycle produces thousands of invoices with a credit balance after a plan migration campaign.', cause: 'The migration moved customers to a new plan with a different billing mode: the old plan was billed in advance, the new in arrears. The change order credited the unused remainder of the old plan and charged nothing for the new one until the following cycle.', fix: 'Nothing was lost, but the cash timing and the customer message were wrong. Test every catalog change with proration scenarios on several cycle days (first, middle, last, and month lengths 28 to 31). Add bill-run sanity checks: distribution of invoice totals compared with the previous run for the same cycle.' },
    { title: 'Suspended despite paying on time', symptom: 'Customers who paid by bank transfer are suspended for non-payment two days after the due date.', cause: 'Payments arrived in a daily file from the bank. A file was rejected for a trailer count mismatch and nobody reprocessed it. Collections ran on the unpaid balance.', fix: 'Monitor expected payment files by calendar; an absent or rejected file blocks the collections step for affected methods. Restore, reverse late fees, and make the suspend action re-check the live balance at execution time.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A customer on a 60 plan (billed in advance) changes to a 90 plan on day 11 of a 30-day cycle, so 20 days remain. Print the credit for the old plan, the partial charge for the new plan, the net proration, and the plan total on the next bill including the next month in advance.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal prorate(String monthly, int days, int cycleDays) {
        return new BigDecimal(monthly).multiply(BigDecimal.valueOf(days))
                .divide(BigDecimal.valueOf(cycleDays), 2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        int cycle = 30, changeDay = 11;
        int remaining = cycle - changeDay + 1;                 // 20 days, change day included
        BigDecimal credit = prorate("60", remaining, cycle);
        BigDecimal charge = prorate("90", remaining, cycle);
        BigDecimal net = charge.subtract(credit);
        BigDecimal nextBill = net.add(new BigDecimal("90.00"));
        System.out.println(credit + " " + charge + " " + net + " " + nextBill);
    }
}`, options: ['20.00 30.00 10.00 100.00', '40.00 60.00 20.00 110.00', '40.00 60.00 20.00 90.00', '22.00 33.00 11.00 101.00'], answer: 1, run: true, expect: '40.00 60.00 20.00 110.00', explain: 'The customer already paid 60 for this cycle. Twenty unused days of the old plan are credited (40) and twenty days of the new plan are charged (60). The next bill shows that net 20 plus 90 in advance: 110 for a “90 plan”, once.' },
    { kind: 'predict', q: 'A plan includes 5 GB (5,120 MB). Extra data is charged 10 per started GB. Three sessions use 2,000, 2,500 and 2,000 MB. Print the MB over the allowance, the number of charged blocks and the amount.', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        long allowance = 5120, used = 0, over = 0;
        long[] sessions = { 2000, 2500, 2000 };
        for (long mb : sessions) {
            long before = used;
            used += mb;
            over += Math.max(0, used - Math.max(before, allowance));   // part of this event above the bucket
        }
        long blocks = (over + 1023) / 1024;                             // per started GB
        BigDecimal amount = new BigDecimal("10.00").multiply(BigDecimal.valueOf(blocks));
        System.out.println(over + " " + blocks + " " + amount);
    }
}`, options: ['1380 1 10.00', '1380 2 20.00', '6500 7 70.00', '1500 2 20.00'], answer: 1, run: true, expect: '1380 2 20.00', explain: 'Total use is 6,500 MB, 1,380 above the bucket. The third session is the one that crosses the line: it is split into a free part and a charged part. “Per started GB” rounds 1.35 GB up to 2 blocks. The rounding unit is part of the price plan and a classic source of disputes.' },
    { kind: 'predict', q: 'Mediation receives five records. A duplicate has the same charging id and sequence number; a higher sequence number is a legitimate partial record of the same long session. Print unique records, duplicates dropped and billable seconds.', code: `import java.util.*;

public class Main {
    record Cdr(String source, String chargingId, int seq, int seconds, String file) {}

    public static void main(String[] a) {
        List<Cdr> in = List.of(
            new Cdr("GW1", "c1", 1, 60, "f001"),
            new Cdr("GW1", "c1", 1, 60, "f001"),      // same record twice in one file
            new Cdr("GW1", "c1", 2, 120, "f002"),     // partial record: session continued
            new Cdr("GW1", "c2", 1, 30, "f002"),
            new Cdr("GW1", "c2", 1, 30, "f009"));     // file re-sent under a new name
        Set<String> seen = new HashSet<>();
        int dup = 0, seconds = 0;
        for (Cdr c : in) {
            String key = c.source() + "|" + c.chargingId() + "|" + c.seq();
            if (!seen.add(key)) { dup++; continue; }
            seconds += c.seconds();
        }
        System.out.println(seen.size() + " " + dup + " " + seconds);
    }
}`, options: ['5 0 300', '3 2 210', '2 3 90', '4 1 240'], answer: 1, run: true, expect: '3 2 210', explain: 'The key is source + charging id + sequence. File name is deliberately not part of it, so the re-sent file is caught. The second partial record of session c1 is kept: dropping it would lose 120 seconds of real usage.' },
    { kind: 'predict', q: 'A prepaid balance of 2.50 pays for data at 0.01 per MB. The gateway asks for quota in 100 MB slices. The customer uses 230 MB and stops. Print the MB granted in each request, the total MB charged and the final balance.', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    static BigDecimal balance = new BigDecimal("2.50"), reserved = BigDecimal.ZERO;
    static final BigDecimal PER_MB = new BigDecimal("0.01");

    static long reserve(long wantMb) {                        // grant what the free balance can pay for
        long affordable = balance.subtract(reserved).divide(PER_MB).longValue();
        long grant = Math.min(wantMb, affordable);
        reserved = reserved.add(PER_MB.multiply(BigDecimal.valueOf(grant)));
        return grant;
    }
    static void settle(long grantedMb, long usedMb) {         // charge what was used, release the rest
        reserved = reserved.subtract(PER_MB.multiply(BigDecimal.valueOf(grantedMb)));
        balance = balance.subtract(PER_MB.multiply(BigDecimal.valueOf(usedMb)));
    }
    public static void main(String[] a) {
        long toUse = 230, charged = 0;
        List<Long> grants = new ArrayList<>();
        while (toUse > 0) {
            long g = reserve(100);
            if (g == 0) break;
            long used = Math.min(g, toUse);
            settle(g, used);
            grants.add(g); charged += used; toUse -= used;
        }
        System.out.println(grants + " " + charged + " " + balance);
    }
}`, options: ['[100, 100, 100] 300 -0.50', '[100, 100, 50] 230 0.20', '[100, 100, 50] 250 0.00', '[100, 100, 30] 230 0.20'], answer: 1, run: true, expect: '[100, 100, 50] 230 0.20', explain: 'The third request can only be granted 50 MB because 0.50 is left. The customer uses 30 of it; the unused 20 MB reservation is released at settlement. Reserving before use is what stops a prepaid balance going negative, and releasing unused quota is what stops money being stranded.' },
    { kind: 'concept', q: 'A customer joins on day 19 of a 30-day cycle on a 60 plan billed in advance. What is the plan amount on the first bill, before fees and tax?', options: ['60.00', '24.00', '84.00', '36.00'], answer: 2, explain: 'Days 19 to 30 are 12 days: 60 × 12/30 = 24 in arrears for the partial cycle, plus 60 in advance for the next full cycle. 84 in total. From the second bill on it is 60.' },
    { kind: 'concept', q: 'What is the main difference between online and offline charging?', options: ['Online uses the internet', 'Online charging authorises usage before and during the session against a balance; offline charging records usage and rates it afterwards', 'Offline charging is for roaming only', 'There is no difference in 4G'], answer: 1, explain: 'Online charging is in the service path: no quota, no service. Offline charging is out of the path: records are collected and billed later. Prepaid needs online; postpaid historically used offline; convergent systems do both from one balance and rating engine.' },
    { kind: 'concept', q: 'A handset with a standalone price of 800 is sold for 400 with a 24-month service contract at 50 a month (standalone 1,200). How much of the 1,600 total is allocated to the handset under ASC 606 / IFRS 15?', options: ['400', '640', '800', '0'], answer: 1, explain: 'Total standalone value is 2,000, of which the handset is 40%. 40% of the 1,600 contract price is 640, recognised when the handset is delivered. The remaining 960 is service revenue at 40 a month, although the customer is invoiced 50.' },
    { kind: 'concept', q: 'Revenue assurance finds 1,000,000 data records leaving the gateways and 998,400 rated events for the same day. What is the first thing to establish?', options: ['That 0.16% is acceptable', 'Where the 1,600 went: mediation rejects, duplicates removed, filtered zero-volume records, or lost in transfer, each with a count', 'That the gateways are wrong', 'Whether customers complained'], answer: 1, explain: 'A reconciliation must balance: records in = records out + duplicates + filtered by rule + rejected to an error queue. Any remainder is unexplained loss. Rejects need an owner and an ageing report, because usage that is not recycled in time can no longer be billed.' }
  ],
  interview: [
    { q: 'Walk me through how a data session becomes a line on a bill.', a: '<ol><li>The core gateway meters the session and emits charging records (several for a long session).</li><li>Mediation collects, validates, deduplicates, correlates partials and enriches with subscriber and plan as of the event time.</li><li>Rating applies the plan: decrement an allowance, increase a counter towards a threshold, or price it.</li><li>The rated event is stored against the subscriber’s current bill cycle.</li><li>At cycle close the bill run aggregates usage, adds recurring and one-time charges, discounts, credits, instalments, taxes and fees.</li><li>The invoice is formatted, delivered and posted to accounts receivable.</li></ol>On an unlimited plan the amount is zero but the pipeline still runs, because counters drive policy and the records feed assurance.', lvl: 'core' },
    { q: 'Explain proration with numbers.', a: 'Proration charges a recurring fee for a fraction of the cycle. In a 30-day cycle, changing from a 60 plan to a 90 plan with 20 days left: credit 60 × 20/30 = <b>40</b>, charge 90 × 20/30 = <b>60</b>, net <b>20</b>. Design choices to state explicitly: days in the denominator (actual days in the cycle or a fixed 30), whether the change day belongs to the old or new plan, rounding per line, and which products are not prorated at all (some fees, some add-ons).', fu: 'What about February? With an actual-days basis the daily rate is higher in a 28-day cycle; both the credit and the charge use the same basis, so the customer is treated consistently.', lvl: 'core' },
    { q: 'Online versus offline charging: how does credit control work?', a: 'In online charging the gateway asks the charging system for <b>quota</b> before letting traffic flow. The system reserves an amount from the balance and grants a slice (for example 100 MB or a time limit). When the slice is used or expires, the gateway reports usage and asks for more; the system debits what was used, releases what was not, and reserves again. At session end the last slice is settled. In 4G this is Diameter credit control on the Gy interface to an OCS; in 5G the session management function calls the converged charging function (CHF) over an HTTP service interface.', fu: 'How big should a slice be? Small slices are accurate but generate signalling load; large slices lock balance and can let several parallel sessions overrun. Size by balance and by service.', lvl: 'deep' },
    { q: 'What does mediation do, and why is it hard?', a: 'It turns many vendor-specific record formats into one clean stream: collection with completeness checks (file sequence gaps), decoding, validation, <b>deduplication</b>, <b>correlation</b> of partial records, enrichment, filtering and routing. It is hard because of volume (billions of records a day), late and out-of-order arrival, re-deliveries, format changes with every network software upgrade, and because any record lost here is revenue nobody will ever see.', lvl: 'core' },
    { q: 'How would you design duplicate detection for usage records at scale?', a: 'Define a deterministic key from network identity (element, charging id, sequence number). Partition the duplicate store by event date and hash of key so lookups are local. Keep keys for the maximum re-delivery window, for example 60 to 90 days for roaming. Make the check and the insert atomic (unique constraint or compare-and-set). Send duplicates to a counted reject stream rather than silently dropping them, so reconciliation can still balance.', lvl: 'deep' },
    { q: 'Why are customers spread across bill cycles?', a: 'To level load on the bill run, the print and delivery channels, payment processing and the call centres that take bill questions, and to smooth cash collection. A customer keeps a cycle day for life unless moved. Consequences for engineers: “the month” is different for each customer, counters reset on the customer’s cycle boundary, and any batch job must be cycle-aware.', lvl: 'core' },
    { q: 'What is on a typical postpaid bill?', a: '<ul><li>Recurring plan charges per line, in advance.</li><li>Discounts: multi-line, autopay, employer or loyalty.</li><li>Add-ons and features.</li><li>Usage charges in arrears: international, roaming, overage.</li><li>Equipment: instalment for each financed device, and matching promotional credits.</li><li>One-time charges and prorations from changes in the cycle.</li><li>Taxes, government fees and operator surcharges, unless the plan price includes them.</li><li>Payments received, previous balance, amount due and due date.</li></ul>', lvl: 'core' },
    { q: 'How does dunning work and what must the system get right?', a: 'A policy by risk segment defines steps after the due date: reminder messages, late fee, offer of a payment arrangement, suspension, deactivation, hand-over to a collections agency, write-off. The system must act on the <b>current</b> balance at execution time, pause for open disputes and promised payments, respect regulatory notice periods, be idempotent per step, and reverse cleanly when a payment arrives. Suspension for non-payment is a hold on the line: see <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle</a>.', lvl: 'deep' },
    { q: 'How is roaming usage settled between operators?', a: 'The visited network records the usage and sends it to the home operator, traditionally as <b>TAP</b> (Transferred Account Procedure) files through a data clearing house, which validates and converts them. The home operator rates the usage for its customer under the retail plan and pays the visited operator the wholesale rate through financial clearing. GSMA’s <b>Billing and Charging Evolution</b> (BCE) simplifies this for high volumes by settling on aggregated usage reports instead of per-event files. Records arrive late, so the retail bill may show roaming a cycle later.', lvl: 'deep' },
    { q: 'What is revenue assurance? Give examples of leakage.', a: 'A control function that checks every delivered service is billed correctly. Leakage examples: active lines missing from billing, usage records dropped or rejected and never recycled, wrong price version, promotions that never expire, features provisioned but not charged, fail-open prepaid sessions. Controls: stage-to-stage count and volume reconciliation, comparison of network subscriber data with billing, test call generators that make known usage and check the bill, and trend monitoring per product.', lvl: 'core' },
    { q: 'How do taxes and fees work on a US wireless bill?', a: 'At principle level: several layers apply by the customer’s service address, including state and local sales or communications taxes, federal and state universal service contributions, emergency-calling (911) fees, and operator-imposed regulatory or administrative surcharges that are not taxes. Rates vary by thousands of jurisdictions and change often, so billing calls a tax engine with the address and the charge type. Some plans advertise “taxes and fees included”: the operator still calculates and remits them, but absorbs them in the price.', lvl: 'deep' },
    { q: 'How would you make a bill run reliable and re-runnable?', a: 'Process per account in idempotent units keyed by account and cycle. Write invoice lines in a draft state, validate (totals, negative amounts, comparison with the previous invoice), then confirm. Checkpoint progress so a failed run resumes without double charging. Never mutate rated usage: mark events as billed with the invoice id. Keep a pre-bill sample review and automatic anomaly checks before release. A wrong bill that has been sent is fixed by adjustment on the next bill or a rebill, with an audit trail.', lvl: 'deep' }
  ],
  code: [
    { title: 'Proration and first-bill lines (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

record BillLine(String type, String description, LocalDate from, LocalDate to, BigDecimal amount) {}

final class Proration {
    /** Charge for [from, to] inclusive inside a cycle [cycleStart, cycleEnd], actual-days basis, rounded per line. */
    static BigDecimal partial(BigDecimal monthly, LocalDate from, LocalDate to, LocalDate cycleStart, LocalDate cycleEnd) {
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        long cycleDays = ChronoUnit.DAYS.between(cycleStart, cycleEnd) + 1;
        return monthly.multiply(BigDecimal.valueOf(days))
                      .divide(BigDecimal.valueOf(cycleDays), 2, RoundingMode.HALF_UP);
    }

    /** Lines created when a recurring product changes on changeDate; the old one was billed in advance. */
    static List<BillLine> planChange(String oldPlan, BigDecimal oldPrice, String newPlan, BigDecimal newPrice,
                                     LocalDate changeDate, LocalDate cycleStart, LocalDate cycleEnd) {
        List<BillLine> lines = new ArrayList<>();
        lines.add(new BillLine("CREDIT", oldPlan + " unused days", changeDate, cycleEnd,
                partial(oldPrice, changeDate, cycleEnd, cycleStart, cycleEnd).negate()));
        lines.add(new BillLine("RECURRING", newPlan + " partial period", changeDate, cycleEnd,
                partial(newPrice, changeDate, cycleEnd, cycleStart, cycleEnd)));
        LocalDate nextStart = cycleEnd.plusDays(1);
        lines.add(new BillLine("RECURRING", newPlan + " in advance", nextStart, nextStart.plusMonths(1).minusDays(1), newPrice));
        return lines;
    }

    static BigDecimal total(List<BillLine> lines) {
        return lines.stream().map(BillLine::amount).reduce(BigDecimal.ZERO, BigDecimal::add);   // sum of stored, rounded lines
    }
}`, note: 'Every line carries the period it covers. The invoice total is the sum of stored line amounts, so it always matches what the customer sees.' },
    { title: 'Usage dedup and stage reconciliation (Postgres)', lang: 'sql', code: `CREATE TABLE usage_event (
  source_element  text        NOT NULL,
  charging_id     text        NOT NULL,
  record_seq      int         NOT NULL,
  imsi            text        NOT NULL,
  subscriber_id   bigint,                         -- resolved as of event_time; NULL = not yet matched
  event_time      timestamptz NOT NULL,
  volume_bytes    bigint      NOT NULL CHECK (volume_bytes >= 0),
  rating_group    int,
  visited_plmn    text,                           -- set when roaming
  file_id         text        NOT NULL,
  rated_amount    numeric(12,4),
  invoice_id      bigint,                         -- set by the bill run, never cleared
  PRIMARY KEY (source_element, charging_id, record_seq, event_time)
) PARTITION BY RANGE (event_time);

-- Load is idempotent: a re-sent file inserts nothing new, and we can count what was skipped.
INSERT INTO usage_event (source_element, charging_id, record_seq, imsi, event_time, volume_bytes, file_id)
SELECT source_element, charging_id, record_seq, imsi, event_time, volume_bytes, file_id
FROM   staging_usage
ON CONFLICT DO NOTHING;

-- Daily control: every record must be accounted for at each stage.
SELECT c.business_date,
       c.records_from_network,
       c.duplicates_dropped,
       c.rejected,
       count(u.*)                                        AS loaded,
       count(u.*) FILTER (WHERE u.subscriber_id IS NULL) AS unmatched,
       count(u.*) FILTER (WHERE u.rated_amount IS NULL)  AS unrated,
       c.records_from_network - c.duplicates_dropped - c.rejected - count(u.*) AS unexplained
FROM   mediation_control c
LEFT JOIN usage_event u
       ON u.event_time >= c.business_date AND u.event_time < c.business_date + 1
GROUP  BY c.business_date, c.records_from_network, c.duplicates_dropped, c.rejected
ORDER  BY c.business_date DESC;`, note: 'The “unexplained” column should be zero every day. Unmatched and unrated rows are the recycle queue and need an ageing report.' },
    { title: 'Prepaid reservation (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

/** Reserve -> debit -> release for one prepaid balance. One instance per account, guarded by a lock or a DB row lock. */
final class Balance {
    private BigDecimal amount;
    private final Map<String, BigDecimal> reservations = new HashMap<>();   // key: session id + request number

    Balance(BigDecimal amount) { this.amount = amount; }

    BigDecimal free() {
        return amount.subtract(reservations.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    /** Idempotent: a repeated request with the same key returns the same grant. */
    synchronized BigDecimal reserve(String requestKey, BigDecimal wanted) {
        BigDecimal existing = reservations.get(requestKey);
        if (existing != null) return existing;
        BigDecimal grant = wanted.min(free()).max(BigDecimal.ZERO);
        if (grant.signum() > 0) reservations.put(requestKey, grant);
        return grant;
    }

    /** Debit what was used and release the remainder of the reservation. Safe to call twice. */
    synchronized void settle(String requestKey, BigDecimal used) {
        BigDecimal held = reservations.remove(requestKey);
        if (held == null) return;                                   // already settled
        amount = amount.subtract(used.min(held));
    }

    synchronized BigDecimal amount() { return amount; }
}`, note: 'Reservations also need an expiry: a gateway that crashes never settles, and the held amount must return to the balance after the validity time.' }
  ]
});
