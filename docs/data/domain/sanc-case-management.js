IA.register({
  track: 'domain',
  slug: 'sanc-case-management',
  title: 'Alerts, cases & audit',
  tagline: 'Screening only says “this might be a match”. Case management is everything after that: a held booking or payment, a person who decides, a second person who confirms, an action in the operational system, a report to the regulator, and a record that proves all of it years later.',
  tldr: {
    problem: 'An alert holds real cargo or real money. If nobody decides, the customer waits and costs grow. If someone decides wrongly, or one person can release their own alert, or the release never reaches the operational system, or nobody can show why an alert was closed three years ago, the firm has a compliance failure even with perfect matching.',
    model: 'A <b>state machine</b> with an <b>append-only audit trail</b>. Alert → level-1 review → clear as false positive (with a second approver) or escalate → level-2 / compliance officer → <b>true match</b> or false positive → <b>release</b>, <b>reject</b> or <b>block</b> → regulatory <b>report</b>. Every transition records who, when, why and the evidence. The hold and release of the business object are idempotent commands driven only by the case decision.',
    hook: 'The alert is the question; the case is the answer with proof. Design for the audit that happens years later: “show me why this was released, by whom, against which list.”',
    facts: [
      { v: '10 business days', l: 'OFAC deadline to file a blocked-property report or a rejected-transaction report after the action' },
      { v: '30 September', l: 'due date of the annual report of blocked property to OFAC, covering property held as of 30 June' },
      { v: '5', l: 'components of OFAC’s compliance framework (2019): management commitment, risk assessment, internal controls, testing and auditing, training' }
    ]
  },
  intro: {
    what: 'When <a href="sanc-screening.html">screening</a> finds a possible match, it creates an <b>alert</b> and the booking, shipment or payment is put on <b>hold</b>. Analysts work through alerts. Most are false positives and are closed with a reason. A few are real and lead to rejecting the business, freezing assets or cargo, and reporting to the authority. The case management system is the workflow tool and the evidence store for that process.',
    analogy: { icon: '🧾', title: 'A hospital triage desk with a logbook', text: 'Everyone flagged at the door waits until a nurse looks at them. Easy cases are sent home with a note in the logbook, countersigned by a colleague. Unclear cases go to a doctor. Serious cases are admitted and reported. Nobody leaves without an entry, and no entry is ever erased.' },
    steps: [
      { t: 'Alert and hold', d: 'Screening returns a hit. An alert is created with the input data, the list entry, the score and the list version. The operational system puts the booking or payment on hold.' },
      { t: 'Level-1 review', d: 'An analyst compares the details: full name, address, date of birth or registration number, country, business context. Outcome: “false positive” with a documented reason, or “cannot rule out”: escalate.' },
      { t: 'Second pair of eyes', d: 'A different person approves the proposed closure. This is <b>four-eyes</b> or <b>maker-checker</b>: the maker proposes, the checker confirms, and they can never be the same user.' },
      { t: 'Level-2 decision', d: 'Escalated alerts go to a senior analyst or compliance officer who may ask the customer or the business for more information and decides: true match or false positive.' },
      { t: 'Disposition', d: '<b>Release</b> (false positive, or true match covered by a licence), <b>reject</b> (refuse the business) or <b>block</b> (freeze funds or hold cargo). The operational system executes it.' },
      { t: 'Report and retain', d: 'Blocks and rejections under US jurisdiction are reported to OFAC within 10 business days; other regimes have their own reports. The whole record is retained for the legal period.' }
    ],
    widget: 'sanc-case-management-intro',
    terms: [
      ['alert', 'One potential match produced by screening: a business record against a list entry.'],
      ['case', 'A container for one or more related alerts investigated together, for example all alerts for one customer.'],
      ['disposition', 'The final decision on an alert or case and the reason code for it.'],
      ['maker-checker / four-eyes', 'A control where one person proposes an action and a different person approves it.'],
      ['SLA', 'Service level agreement: the target time to decide an alert, for example within hours for a held booking.'],
      ['true match / false positive', 'True match: the record really is the listed party. False positive: it only looks similar.'],
      ['voluntary self-disclosure (VSD)', 'Telling the regulator about your own apparent violation before they find it. It reduces the penalty.'],
      ['below-the-line testing', 'Sampling records that scored just below the alert threshold to check that no true matches are hiding there.']
    ]
  },
  visual: {
    title: 'Drive an alert through its lifecycle',
    caption: 'Pick the acting user, then press an action. Only the transitions that are legal from the current state are enabled, and the audit log grows with every step. Try to approve a clearance as the same user who proposed it: the four-eyes rule refuses and that refusal is logged too.'
  },
  gotchas: [
    { trap: 'Maker and checker can be the same person', why: 'If the analyst who proposes “false positive” can also approve it, by using a second role, a shared account, or because the check is only in the user interface, there is no four-eyes control. One mistaken or dishonest user can release a sanctioned party.', fix: 'Enforce it in the domain model and the database: the approval command is rejected when <code>approver = proposer</code>, with a constraint as backstop. No shared accounts; identity comes from the authenticated principal, never from a request field.' },
    { trap: 'Editable history', why: 'If a closed alert can be reopened and its reason overwritten, or records can be deleted, the evidence is worthless. Auditors test exactly this.', fix: 'Append-only events. Corrections are new events that refer to the old one. Revoke UPDATE and DELETE on the audit tables for the application role, and consider hash-chaining events so tampering is detectable.' },
    { trap: 'Release that never arrives, or arrives twice', why: 'The case tool and the operational system (booking, terminal, payment engine) are separate systems. A lost release message leaves cargo held for days after the alert was cleared. A duplicated or out-of-order message can release a shipment that has since been held again for a new hit.', fix: 'Transactional outbox for decisions, idempotency key per decision, and a hold model where each hold has its own id: “release hold H-17” cannot release H-18. Reconcile both systems daily: every open hold has an open alert and the reverse.' },
    { trap: 'Suppression rules without expiry', why: 'To cut repeat alerts, teams add rules such as “never alert customer C against entry E”. If the rule outlives a change in the customer’s data or the list entry, a real match is suppressed silently.', fix: 'Each rule stores the data fingerprint and list entry version it was decided on, an owner, an approval and an expiry date. It is invalidated automatically when either side changes.' },
    { trap: 'Closing alerts in bulk to hit the SLA', why: 'Backlog pressure leads to mass closure with a generic reason (“no match”). Regulators treat poorly reasoned closures as a control failure, and the one true match in the pile becomes a violation.', fix: 'Structured reason codes plus the specific discriminating fact (“list entry born 1961, customer born 1990, verified by passport”). Quality-assure a sample of closures. Fix volume at the source by tuning and deduplication, not at the desk.' },
    { trap: 'Reporting deadline counted from the wrong event', why: 'The 10 business days for an OFAC blocked-property report run from the date the property was <b>blocked</b>, not from the date the investigation finished or the report was drafted. Weekends and public holidays do not count, which makes hand-calculated dates error-prone.', fix: 'Compute the due date from the blocking timestamp with a business-day calendar, store it on the case, and alert before it. Keep the calendar as data.' },
    { trap: 'Tuning without governance', why: 'A threshold or rule change alters which matches are found. An undocumented change that “reduced noise” looks, after a miss, like the firm deliberately weakened its control.', fix: 'Treat matching configuration as a model: change request, impact analysis on replayed traffic, recall test on known true matches, below-the-line sample, approval by compliance, version on every alert. See <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>.' }
  ],
  scenarios: [
    { title: 'Cleared alert, cargo still held', symptom: 'A customer complains that a container has been sitting in the terminal for four days. The case tool shows the alert was cleared as a false positive on day one.', diagnose: 'Compare open holds in the operational system with open alerts in the case system.', cause: 'The release event was published before the database transaction committed and was lost in a broker failover. Nothing retried it, and no reconciliation looked for “hold without open alert”.', fix: 'Write the decision and an outbox row in one transaction and publish from the outbox with retries. Make release idempotent on the hold id. Add a scheduled reconciliation that lists holds with no open alert and alerts with no hold, and page someone when either list is not empty.', lang: 'sql', fixCode: `-- holds with no open or blocked alert behind them (should be empty)
SELECT h.hold_id, h.business_ref, h.placed_at
FROM hold h
LEFT JOIN alert a ON a.alert_id = h.alert_id
     AND a.state <> 'CLEARED'   -- BLOCKED and REPORTED alerts keep their hold
WHERE h.released_at IS NULL AND a.alert_id IS NULL;` },
    { title: 'Ten thousand alerts after a list update', symptom: 'A list update adds an entity with a very common trading name as a weak alias. Next morning the queue has thousands of new alerts across bookings from the same few hundred customers. The SLA for held bookings is breached within hours.', cause: 'Alerts were created per booking, not per customer and list entry. The same decision had to be made again for every booking of the same customer.', fix: 'Deduplicate: one alert per (party fingerprint, list entry version). New bookings with the same pair attach to the open alert and inherit its outcome. Once cleared, a good-guy rule with expiry suppresses repeats. Prioritise the queue by business impact: cargo with the nearest cut-off first.' },
    { title: 'True match found after delivery', symptom: 'A periodic re-screen flags a consignee as a true match. Three shipments were delivered to it during the two days between the list update and the re-screen.', cause: 'Delta re-screening lagged the list publication. The three deliveries are apparent violations.', fix: 'Stop further business and block what is still in possession. Escalate to legal for a <b>voluntary self-disclosure</b> decision: under OFAC’s enforcement guidelines a VSD halves the base penalty, and a strong compliance programme and prompt remediation are mitigating factors. Preserve all records. Then fix the root cause: list ingestion latency and re-screen triggering.' },
    { title: 'Auditor asks: why was this released in 2023?', symptom: 'An internal audit samples 50 closed alerts. For 12 the team cannot show which list version was used or what the customer record looked like at the time, because the customer master data has since changed.', cause: 'The alert stored references to live data instead of snapshots.', fix: 'Store with each alert an immutable snapshot of the screened input, the list entry as it was, list and engine versions, score, and every decision with user, time and reason. Retention is 10 years for OFAC-relevant records since March 2025. Test the archive by actually replaying old alerts.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Property is blocked on 6 March 2026. The program computes the report due date as 10 business days later (weekends skipped, public holidays ignored). What is printed?', code: `import java.time.DayOfWeek;
import java.time.LocalDate;

public class Main {
    static LocalDate plusBusinessDays(LocalDate d, int n) {
        while (n > 0) {
            d = d.plusDays(1);
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY) n--;
        }
        return d;
    }

    public static void main(String[] a) {
        LocalDate blockedOn = LocalDate.of(2026, 3, 6);
        LocalDate due = plusBusinessDays(blockedOn, 10);          // public holidays ignored in this sketch
        System.out.println(blockedOn.getDayOfWeek() + " " + due + " " + due.getDayOfWeek());
        System.out.println(blockedOn.plusDays(10));
    }
}`, options: ['FRIDAY 2026-03-20 FRIDAY\n2026-03-16', 'FRIDAY 2026-03-16 MONDAY\n2026-03-16', 'FRIDAY 2026-03-19 THURSDAY\n2026-03-16', 'FRIDAY 2026-03-20 FRIDAY\n2026-03-20'], answer: 0, run: true, expect: 'FRIDAY 2026-03-20 FRIDAY\n2026-03-16', explain: '6 March 2026 is a Friday. Ten business days are the weekdays 9–13 and 16–20 March, so the due date is Friday 20 March. Adding 10 calendar days gives Monday 16 March, four days too early. A real implementation also needs a public-holiday calendar, kept as data.' },
    { kind: 'predict', q: 'An alert state machine with a maker-checker rule processes five commands. What is printed?', code: `import java.util.*;

public class Main {
    enum State { OPEN, PENDING_CLEAR, CLEARED, ESCALATED, CONFIRMED, BLOCKED }
    record Cmd(String user, String action) {}

    public static void main(String[] a) {
        State s = State.OPEN;
        String maker = null;
        List<String> audit = new ArrayList<>();
        List<Cmd> cmds = List.of(
            new Cmd("ana", "PROPOSE_CLEAR"),
            new Cmd("ana", "APPROVE_CLEAR"),      // same user tries to approve her own proposal
            new Cmd("ben", "BLOCK"),              // not allowed from this state
            new Cmd("ben", "APPROVE_CLEAR"),
            new Cmd("ben", "APPROVE_CLEAR"));     // duplicate click / redelivered message
        for (Cmd c : cmds) {
            State next = switch (c.action()) {
                case "PROPOSE_CLEAR" -> s == State.OPEN ? State.PENDING_CLEAR : null;
                case "APPROVE_CLEAR" -> s == State.PENDING_CLEAR && !c.user().equals(maker) ? State.CLEARED : null;
                case "BLOCK" -> s == State.CONFIRMED ? State.BLOCKED : null;
                default -> null;
            };
            if (next == null) { audit.add("REJECTED " + c.action() + " by " + c.user()); continue; }
            if (c.action().equals("PROPOSE_CLEAR")) maker = c.user();
            audit.add(s + "->" + next + " by " + c.user());
            s = next;
        }
        long applied = audit.stream().filter(x -> !x.startsWith("REJECTED")).count();
        System.out.println(s + " applied=" + applied + " rejected=" + (audit.size() - applied));
        System.out.println(audit.get(audit.size() - 2));
    }
}`, options: ['CLEARED applied=2 rejected=3\nPENDING_CLEAR->CLEARED by ben', 'CLEARED applied=3 rejected=2\nPENDING_CLEAR->CLEARED by ana', 'PENDING_CLEAR applied=1 rejected=4\nREJECTED APPROVE_CLEAR by ben', 'BLOCKED applied=3 rejected=2\nPENDING_CLEAR->CLEARED by ben'], answer: 0, run: true, expect: 'CLEARED applied=2 rejected=3\nPENDING_CLEAR->CLEARED by ben', explain: 'ana proposes (applied). ana approving her own proposal is refused by the four-eyes rule. ben cannot BLOCK because the alert was never confirmed as a true match. ben approves (applied). ben’s second, duplicate approval finds the state already CLEARED and has no effect (this sketch logs it as refused), so a redelivered message cannot cause a second release. Refused commands are logged as well: attempts are evidence.' },
    { kind: 'predict', q: 'Screening metrics for one month. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        int screened = 400_000, alerts = 2_400, trueMatches = 6;
        BigDecimal hundred = BigDecimal.valueOf(100);
        BigDecimal alertRate = BigDecimal.valueOf(alerts).multiply(hundred)
            .divide(BigDecimal.valueOf(screened), 2, RoundingMode.HALF_UP);
        BigDecimal fpRate = BigDecimal.valueOf(alerts - trueMatches).multiply(hundred)
            .divide(BigDecimal.valueOf(alerts), 2, RoundingMode.HALF_UP);
        int analystHours = alerts * 5 / 60;                       // 5 minutes per alert
        System.out.println(alertRate + "% " + fpRate + "% " + analystHours + "h");
    }
}`, options: ['0.60% 99.75% 200h', '0.60% 0.25% 200h', '6.00% 99.75% 20h', '0.60% 99.75% 12000h'], answer: 0, run: true, expect: '0.60% 99.75% 200h', explain: '2,400 alerts out of 400,000 screened is 0.60%. 2,394 of 2,400 alerts were false: 99.75%. At 5 minutes each that is 12,000 minutes = 200 analyst hours. Very high false-positive rates are normal in sanctions screening because true matches are rare; the lever is cost per alert and safe suppression, not accepting misses.' },
    { kind: 'concept', q: 'An analyst confirms that the beneficiary of a held USD payment is an SDN. Which disposition is correct?', options: ['Release, and note it in the file', 'Reject and return the funds to the sender', 'Block the funds and file a blocked-property report within 10 business days', 'Hold indefinitely without reporting'], answer: 2, explain: 'A blocked person has an interest in the funds, so they are frozen in a blocked account. Returning them would give value back toward the target. See block versus reject in <a href="sanc-basics.html">Sanctions basics</a>.' },
    { kind: 'concept', q: 'What is below-the-line testing?', options: ['Testing the system below normal load', 'Reviewing a sample of records that scored just below the alert threshold to verify that the threshold is not hiding true matches', 'Testing only low-risk customers', 'Removing alerts below a score'], answer: 1, explain: 'It gives evidence for the false-negative side, which normal operations never see. Above-the-line testing asks the opposite: could the threshold be raised without losing true matches.' },
    { kind: 'concept', q: 'Which design best guarantees that a release is executed exactly once in the booking system?', options: ['Send the release twice to be safe', 'A distributed transaction across both systems', 'An outbox row written with the decision, at-least-once delivery, and an idempotent “release hold H” operation keyed by hold id and decision id', 'A nightly batch that releases everything cleared that day'], answer: 2, explain: 'At-least-once delivery plus idempotent handling gives the effect of exactly-once. Keying on the specific hold prevents an old release from freeing a newer hold on the same booking.' },
    { kind: 'concept', q: 'Under OFAC’s enforcement guidelines, what is the effect of a voluntary self-disclosure in a non-egregious case?', options: ['No penalty is possible', 'The base penalty is half of what it would otherwise be', 'The penalty doubles', 'It has no effect'], answer: 1, explain: 'With a VSD in a non-egregious case the base amount is half the transaction value (capped); without it, the base is the applicable schedule amount. The final figure is then adjusted for aggravating and mitigating factors, including the quality of the compliance programme.' }
  ],
  interview: [
    { q: 'Walk me through what happens after a screening hit.', a: '<p>The engine creates an alert with a snapshot of the input, the matched list entry, score, rule and versions. The business object goes on hold. The alert enters a queue, prioritised by impact and deadline. A level-1 analyst reviews and either proposes a false-positive closure, which a second person approves, or escalates. Level 2 investigates further and decides. For a false positive the hold is released. For a true match the business is rejected or the property blocked, legal is involved, and the regulator is notified where required. Every step is appended to the audit trail, and the final record is retained.</p>', lvl: 'core' },
    { q: 'What is the difference between an alert and a case?', a: '<p>An alert is one potential match: this party on this booking against this list entry. A case groups related alerts, and evidence, notes and requests for information, into one investigation with one owner and one outcome, for example all alerts for a customer against the same listed entity. Grouping avoids deciding the same question a hundred times and gives the investigator the full picture.</p>', lvl: 'core' },
    { q: 'How do you implement four-eyes so it cannot be bypassed?', a: '<p>In the domain: the approve command carries the authenticated user id from the security context; the aggregate rejects it if it equals the proposer, or if the user lacks the checker authority for that alert type. In the database: a check constraint <code>approved_by &lt;&gt; proposed_by</code>. In operations: no shared or technical accounts for decisions, role assignments reviewed, and segregation so that an administrator who can change roles cannot also decide alerts. Rejected attempts are logged. Tests cover the same-user case explicitly.</p>', fu: 'What about an analyst who proposes under their own name and approves through a colleague’s unlocked session?', lvl: 'core' },
    { q: 'What do you store as evidence for each decision?', a: '<ul><li>The input exactly as screened, and its normalised form.</li><li>The list entry as it was, list version and source.</li><li>Engine and configuration version, score, rule or scenario that fired, threshold.</li><li>Each action: user, role, timestamp, old and new state, reason code, free-text reasoning, attachments.</li><li>The operational effect: hold id, release or block confirmation from the downstream system.</li><li>Any report filed, with its reference and date.</li></ul><p>Snapshots, not foreign keys to mutable data.</p>', lvl: 'core' },
    { q: 'Why model the alert lifecycle as a state machine with event sourcing?', a: '<p>The process has a small set of legal states and transitions, and illegal ones (block without confirmation, approve your own proposal, release twice) are exactly what must be impossible. A state machine makes the rules explicit and testable. Event sourcing fits because the regulator wants the history, not only the current state: the event log <b>is</b> the audit trail, current state is a projection of it, and you can rebuild “what did we know at the time”. Costs: schema evolution of events over a 10-year retention, and more care with projections and personal-data deletion requests.</p>', lvl: 'deep' },
    { q: 'How does the hold and release integrate with the booking or payment system?', a: '<p>The operational system owns the object and exposes commands: place hold, release hold, reject, block. The screening call returns a decision id; a hit places a hold with its own id linked to the alert. The case system emits a decision event through an outbox. The operational system consumes it idempotently and confirms. The object can carry several holds (compliance, customs, credit), and proceeds only when none is open. A reconciliation job compares holds and alerts. If the case system is down, holds stay: fail closed.</p>', fu: 'A booking is amended while its alert is open. What happens to the alert and the hold?', lvl: 'deep' },
    { q: 'Which regulatory reports come out of case management?', a: '<p>Under OFAC rules: a <b>blocked-property report</b> within 10 business days of blocking; a <b>rejected-transaction report</b> within 10 business days of rejecting; an <b>annual report of blocked property</b> by 30 September for property held on 30 June. Other regimes have equivalents: in the EU, frozen assets are reported to the national competent authority; in the UK to OFSI. If the facts also suggest money laundering, a SAR goes to the FIU through the AML process (see <a href="sanc-kyc-aml.html">KYC, AML &amp; due diligence</a>). The system should derive due dates and track filing as a state.</p>', lvl: 'core' },
    { q: 'What is a voluntary self-disclosure and what reduces a penalty?', a: '<p>If a firm finds it may have violated sanctions, it can disclose to the regulator before being discovered. Under OFAC’s enforcement guidelines this halves the base penalty. OFAC then weighs general factors, among them whether the conduct was wilful or reckless, harm to the sanctions programme, and the existence and adequacy of the compliance programme. OFAC’s 2019 framework names five components of a good programme: management commitment, risk assessment, internal controls, testing and auditing, and training. For an engineer the takeaway is that the evidence your system keeps is what makes mitigation possible.</p>', lvl: 'deep' },
    { q: 'How do you tune the system without increasing risk?', a: '<p>Under change governance. Propose a change (threshold, algorithm, stop words, suppression rule). Run <b>champion/challenger</b>: replay recent traffic through current and proposed configuration and compare alerts. <b>Backtest</b> against all historical true matches and a synthetic variant set: recall must not drop. Do <b>below-the-line</b> sampling at the new threshold. Document, get compliance approval, deploy with a version stamped on each alert, and monitor volumes after release. Roll back on anomalies.</p>', lvl: 'deep' },
    { q: 'Which metrics would you put on the dashboard?', a: '<ul><li>Alert volume and alert rate per screened item, by source and list.</li><li>False-positive rate and true matches.</li><li>Time to disposition (median and tail) against SLA, split L1 and L2.</li><li>Backlog and its ageing; number of holds past cut-off.</li><li>Escalation rate, reopen rate, QA failure rate.</li><li>List freshness: age of the active list version; re-screen completion time after a delta.</li><li>Suppression rules: count, hits, nearing expiry.</li><li>System health: screening latency, timeouts, items unscreened (must be zero).</li></ul>', lvl: 'core' },
    { q: 'How do you keep alert volume manageable when a list changes?', a: '<p>Screen the delta, not the world: only new and changed entries against the base. Deduplicate on (party fingerprint, list entry version) so a customer with 300 open bookings produces one alert. Attach affected business objects to that alert and apply the outcome to all. Prioritise by operational deadline. Invalidate only those good-guy rules that reference changed entries. For a removed entry, auto-close open alerts with reason “delisted” while keeping history.</p>', lvl: 'deep' },
    { q: 'What is the commercial cost of a hold, and how does it shape the design?', a: '<p>A held container can miss its vessel cut-off and wait a week for the next sailing; storage and demurrage charges accrue; a held payment can miss a currency cut-off. Customers notice within hours. So the design aims at fast, correct decisions: screen as early as data exists, auto-resolve what deterministic rules can prove (documented and approved), give analysts all evidence on one screen, prioritise by deadline, staff queues around cut-off times, and measure the tail of time-to-disposition, not only the average. Speed never comes from skipping the control.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Alert as a state machine (Java 21)', lang: 'java', code: `import java.time.Instant;
import java.util.*;

public sealed interface AlertEvent {
    Instant at(); String user();
    record Opened(Instant at, String user, String businessRef, String listEntry, String listVersion, double score) implements AlertEvent {}
    record ClearProposed(Instant at, String user, String reasonCode, String reasoning) implements AlertEvent {}
    record ClearApproved(Instant at, String user) implements AlertEvent {}
    record Escalated(Instant at, String user, String note) implements AlertEvent {}
    record MatchConfirmed(Instant at, String user, String reasoning) implements AlertEvent {}
    record Blocked(Instant at, String user, String holdId) implements AlertEvent {}
    record Reported(Instant at, String user, String reportRef) implements AlertEvent {}
}

public final class Alert {
    public enum State { OPEN, PENDING_CLEAR, CLEARED, ESCALATED, CONFIRMED, BLOCKED, REPORTED }

    private State state;
    private String proposer;
    private final List<AlertEvent> events = new ArrayList<>();   // the audit trail; never mutated, only appended

    /** Rebuild current state from history. */
    public static Alert replay(List<AlertEvent> history) {
        Alert a = new Alert();
        history.forEach(a::apply);
        return a;
    }

    public void proposeClear(String user, String reasonCode, String reasoning) {
        require(state == State.OPEN || state == State.ESCALATED, "cannot propose clear from " + state);
        if (reasoning == null || reasoning.isBlank()) throw new IllegalArgumentException("reasoning is mandatory");
        apply(new AlertEvent.ClearProposed(Instant.now(), user, reasonCode, reasoning));
    }

    public void approveClear(String user) {
        if (state == State.CLEARED) return;                       // idempotent: a retry changes nothing
        require(state == State.PENDING_CLEAR, "nothing to approve in " + state);
        if (user.equals(proposer)) throw new SecurityException("four-eyes: approver must differ from proposer");
        apply(new AlertEvent.ClearApproved(Instant.now(), user));
    }

    public void confirmMatch(String user, String reasoning) {
        require(state == State.ESCALATED, "only an escalated alert can be confirmed");
        apply(new AlertEvent.MatchConfirmed(Instant.now(), user, reasoning));
    }

    private void apply(AlertEvent e) {
        switch (e) {
            case AlertEvent.Opened o -> state = State.OPEN;
            case AlertEvent.ClearProposed p -> { state = State.PENDING_CLEAR; proposer = p.user(); }
            case AlertEvent.ClearApproved c -> state = State.CLEARED;
            case AlertEvent.Escalated x -> state = State.ESCALATED;
            case AlertEvent.MatchConfirmed m -> state = State.CONFIRMED;
            case AlertEvent.Blocked b -> state = State.BLOCKED;
            case AlertEvent.Reported r -> state = State.REPORTED;
        }
        events.add(e);
    }
    private static void require(boolean ok, String msg) { if (!ok) throw new IllegalStateException(msg); }
}`, note: 'The sealed interface makes the switch exhaustive: adding an event type without handling it does not compile. The user id comes from the authenticated principal in the application service, not from the request body.' },
    { title: 'Append-only audit and four-eyes in the schema (Postgres)', lang: 'sql', code: `CREATE TABLE alert (
  alert_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dedup_key    text NOT NULL UNIQUE,        -- hash(party fingerprint, list entry, list entry version)
  state        text NOT NULL,
  proposed_by  text,
  approved_by  text,
  input_snapshot jsonb NOT NULL,            -- what was screened, frozen
  list_snapshot  jsonb NOT NULL,            -- the list entry as it was
  list_version_id bigint NOT NULL,
  engine_version  text NOT NULL,
  score        numeric(5,4) NOT NULL,
  opened_at    timestamptz NOT NULL DEFAULT now(),
  report_due   date,                        -- business-day calendar applied in the application
  CONSTRAINT four_eyes CHECK (approved_by IS NULL OR approved_by <> proposed_by)
);

CREATE TABLE alert_event (
  alert_id   bigint NOT NULL REFERENCES alert,
  seq        int    NOT NULL,               -- optimistic concurrency: next seq must be free
  event_type text   NOT NULL,
  actor      text   NOT NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  payload    jsonb  NOT NULL,
  prev_hash  bytea,
  hash       bytea  NOT NULL,               -- sha256(prev_hash || payload): tamper evidence
  PRIMARY KEY (alert_id, seq)
);
REVOKE UPDATE, DELETE, TRUNCATE ON alert_event FROM app_role;

-- A new booking for the same party and list entry attaches to the existing alert instead of creating one.
INSERT INTO alert (dedup_key, state, input_snapshot, list_snapshot, list_version_id, engine_version, score)
VALUES ($1, 'OPEN', $2, $3, $4, $5, $6)
ON CONFLICT (dedup_key) DO NOTHING
RETURNING alert_id;

-- Backlog ageing for the dashboard
SELECT CASE WHEN now() - opened_at < interval '4 hours'  THEN '0-4h'
            WHEN now() - opened_at < interval '24 hours' THEN '4-24h'
            ELSE '>24h' END AS age_bucket,
       count(*)
FROM alert
WHERE state IN ('OPEN','PENDING_CLEAR','ESCALATED')
GROUP BY 1 ORDER BY 1;`, note: 'Two concurrent actions on one alert both try to insert the same seq; one fails and retries on fresh state. The constraint is the backstop for the four-eyes rule that the domain code already enforces.' },
    { title: 'Idempotent hold and release (Postgres)', lang: 'sql', code: `CREATE TABLE hold (
  hold_id      uuid PRIMARY KEY,
  business_ref text NOT NULL,               -- booking, container or payment
  alert_id     bigint NOT NULL,
  placed_at    timestamptz NOT NULL DEFAULT now(),
  released_at  timestamptz,
  released_by_decision uuid                 -- the decision that released it
);

-- Release exactly this hold, once. A redelivered decision matches zero rows the second time.
UPDATE hold
SET released_at = now(), released_by_decision = $2
WHERE hold_id = $1 AND released_at IS NULL;

-- The booking may proceed only when no hold of any kind is open.
SELECT NOT EXISTS (
  SELECT 1 FROM hold WHERE business_ref = $1 AND released_at IS NULL
) AS may_proceed;`, note: 'The release names a hold, not a booking. A late message for an old alert cannot free a newer hold on the same booking.' }
  ]
});
