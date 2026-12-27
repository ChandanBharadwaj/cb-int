IA.register({
  track: 'domain',
  slug: 'tel-care-assurance',
  title: 'Customer care & service assurance',
  tagline: 'Two operations rooms look at the same broken cell site. <b>Service assurance</b> sees alarms and wants the root cause. <b>Customer care</b> sees a queue of unhappy callers and wants something true to say. Most of the value, and most of the engineering, is in the link between them: from alarm to incident to affected customer to a message sent before the phone rings.',
  tldr: {
    problem: 'Care is one of the largest running costs of an operator, and most contacts are avoidable: a confusing bill, a missed appointment, an outage nobody announced. Engineers often build one piece (a chat bot, a care desktop, an alarm feed) without knowing the measures the business runs on, or why a fast answer to the wrong person is a legal problem.',
    model: 'Care is a <b>queue with a memory</b>. Contacts arrive at random, are routed by skill, handled by people or software with limited authority, and recorded on a customer history. Assurance is a <b>funnel</b>: thousands of raw alarms are filtered, correlated to a few incidents, tied to a root cause, and matched to the services and customers that depend on it. The two meet in one object, the <b>known issue</b>, which care, the app, the bot and the credit rules all read.',
    hook: 'For any care feature ask four things: <b>who</b> is this (authentication), <b>what</b> do we already know (customer 360 and known issues), <b>what may be done</b> without asking (authority limits), and <b>did it stay fixed</b> (repeat contact within a few days). Speed alone is the wrong goal.',
    facts: [
      { v: '80 / 20', l: 'a common service-level target in contact centres: 80% of calls answered within 20 seconds. It is a convention, not a law; each operation sets its own' },
      { v: '43.2 min', l: 'the downtime allowed in a 30-day month by a 99.9% availability target (43,200 minutes × 0.1%)' },
      { v: '900,000', l: 'user-minutes: the US size test for a reportable communications outage, together with a duration of at least 30 minutes (FCC Part 4 rules; other triggers exist, for example for 911)' }
    ]
  },
  intro: {
    what: '<b>Customer care</b> handles everything a customer asks after the sale: bills, faults, plan changes, moves, complaints, cancellations. It works across phone, chat, app, store and social media. <b>Service assurance</b> is the part of <a href="tel-bss-oss.html">OSS</a> that keeps the network and services working: it collects alarms and performance data, opens and tracks trouble tickets, and plans changes safely. When a fault affects customers, the second has to feed the first within minutes.',
    analogy: { icon: '🏥', title: 'A hospital switchboard and its wards', text: 'Callers reach a switchboard that sorts them by need (IVR and routing). Staff check who is calling before reading out a patient’s record (authentication). Nurses may give some medicines on their own authority and need a doctor for others (credit limits). Meanwhile monitors beep all over the ward; one power failure makes fifty monitors beep, and a good charge nurse shouts “it is the power”, not fifty separate alarms (correlation). If the switchboard is told at once, callers hear “we know, it will be fixed by four” and hang up satisfied.' },
    steps: [
      { t: 'Contact arrives', d: 'A call first meets the <b>IVR</b> (interactive voice response), which plays information, collects the reason and offers self-service. Chat and app messages meet a bot. A caller whose number is known can be greeted by a relevant message, for example a known outage at their address.' },
      { t: 'Identify and authenticate', d: 'Knowing the calling number is identification, not proof. Before any account detail is disclosed or changed the customer proves who they are: app session, account PIN, one-time code to a contact already on file. The strength needed depends on the action. Why this is law and not just hygiene is covered in <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.' },
      { t: 'Route and queue', d: 'The <b>ACD</b> (automatic call distributor) places the contact in a queue by skill, language, value and priority, and offers it to the next suitable agent. <b>Workforce management</b> has forecast how many agents should be there in each half hour.' },
      { t: 'Resolve on one screen', d: 'The agent desktop shows <b>customer 360</b>: products, bills, orders, open tickets, recent contacts, network state at the address. A <b>knowledge base</b> gives the approved answer. The agent acts within a personal <b>authority limit</b>, for example credits up to a set amount.' },
      { t: 'Offer, retain, wrap up', d: '<b>Next best action</b> suggests the one most useful thing to do: fix the autopay failure, suggest a cheaper plan, or say nothing. A customer who wants to leave is sent to a <b>retention</b> team with wider authority. After the call the agent codes the reason; those codes drive every improvement later.' },
      { t: 'Meanwhile, in the network operations centre', d: 'Elements raise <b>alarms</b>. Software removes duplicates and flapping, <b>correlates</b> related alarms using topology and time, and opens one <b>trouble ticket</b> for the probable root cause, checking first whether a planned <b>change window</b> explains it.' },
      { t: 'From fault to customers', d: 'The incident’s sites or fibre segments are matched to services and customers. A <b>known issue</b> is published with area, symptoms and an estimated restore time. IVR, app, bot and agent screens all show it, and affected customers can be told proactively.' },
      { t: 'Close and learn', d: 'Service is verified from customer-side data, not only from a cleared alarm. Linked tickets close together, automatic credits are applied if policy says so, regulators are told where the size test is met, and a problem review removes the cause.' }
    ],
    widget: 'tel-care-assurance-intro',
    terms: [
      ['AHT', 'Average handle time: talk time plus hold time plus after-call work. Drives staffing directly.'],
      ['FCR', 'First contact resolution: share of issues solved without the customer coming back about the same thing within a set window, often 7 days. The window must be stated.'],
      ['containment', 'Share of contacts that start in self-service (IVR, bot, app) and end there. Only good if the issue was actually solved.'],
      ['CSAT / NPS', 'Customer satisfaction with one contact (a score just after it) and Net Promoter Score (percent scoring 9–10 for “would you recommend” minus percent scoring 0–6).'],
      ['Erlang', 'Unit of offered load: one Erlang is one agent busy all the time. Calls per hour × AHT in hours.'],
      ['shrinkage', 'Share of paid time an agent is not available for contacts: breaks, training, sickness, meetings.'],
      ['correlation', 'Grouping alarms that have the same cause, using topology (who feeds whom), time and rules or models.'],
      ['trouble ticket', 'The tracked record of a fault from detection to closure. TM Forum’s API for it is TMF621; alarms are TMF642 and service problems TMF656.'],
      ['SLI / SLO / SLA', 'The measurement, the internal target for it, and the promise to a customer with a remedy (usually a credit) if it is missed.'],
      ['MTTD / MTTR', 'Mean time to detect and mean time to restore. Say which “R” you mean: respond, repair or restore.'],
      ['change window', 'An approved, usually night-time, period in which planned work may interrupt service.'],
      ['known issue', 'A published record of an open incident in customer language: who is affected, what they will notice, when it should end.']
    ]
  },
  visual: {
    title: 'Alarm storm to one incident',
    caption: 'Click any element in the small network to break it. Everything below it loses service and raises its own alarm. Then switch <b>correlation</b> and <b>proactive notice</b> on and off and compare: how many tickets the operations centre sees, how many customers are affected, and roughly how many of them call. The call rates are illustrative assumptions printed under the picture; the topology logic is the real mechanism.'
  },
  gotchas: [
    { trap: 'Making average handle time the target', why: 'Agents who are measured on AHT end calls quickly by transferring, by promising a call back, or by giving a credit to make the customer go away. The issue returns as a second contact. Two 5-minute calls cost more than one 8-minute call and leave the customer angrier.', fix: 'Use AHT for <b>planning</b>, not for judging a person. Judge on first contact resolution, repeat rate within 7 days by issue, quality reviews and credits per contact. Look at them together.' },
    { trap: 'Counting containment as success', why: 'A customer who gives up on the bot, closes the chat and phones an hour later is “contained” in the bot’s report. The better the bot is at blocking the way to a human, the better its number looks.', fix: 'Define containment as: no contact on <b>any</b> channel about the same reason within 72 hours (pick and publish the window). That needs one identity and one reason code across channels.' },
    { trap: 'Planning staff from averages', why: '100 calls per half hour of 5 minutes each is 500 minutes of work, or 16.7 agents busy all the time. With 17 agents the average wait is over 13 minutes, because calls arrive in clumps and lost time is never recovered. With 21 agents it is about 16 seconds. Waiting time explodes as occupancy approaches 100%.', fix: 'Use a queueing model (Erlang C or a simulation) per interval, then add shrinkage: 21 agents on the phones at 30% shrinkage means 30 on the schedule. The intro widget lets you feel the cliff.' },
    { trap: 'Treating every alarm as an incident', why: 'One failed router makes every site behind it raise “link down”. One ticket per alarm produces hundreds of tickets, engineers sent to healthy sites, and the real fault buried in the list.', fix: 'Correlate on topology first (the highest failed ancestor is the suspect), then time, then learned patterns. Keep child alarms linked to the parent so they clear with it. The inventory that holds the topology must be right; bad inventory gives confident wrong answers.' },
    { trap: 'Closing the ticket when the alarm clears', why: 'An element can be healthy while the service is not: sessions that never re-established, a gateway that needs a reboot, a mis-applied configuration after a swap. Customers call again and agents say “it is fixed”.', fix: 'Close on <b>service</b> evidence: traffic back to its normal level for that hour, session success rates, a sample of customer devices reachable. Hold the ticket open for an observation period.' },
    { trap: 'Reading an account aloud because the caller ID matches', why: 'Caller ID can be spoofed and a phone can be in someone else’s hand. In the US, call detail may be disclosed on an incoming call only after a password not based on easily found facts, or by calling back the number on record or posting to the address on record. Name, address and the last payment amount do not qualify as proof.', fix: 'Enforce authentication in the system, not in the script: the desktop, the bot and every tool behind them refuse account data until a recorded authentication of the required level exists. Mask by default.' },
    { trap: 'Unlimited goodwill credits', why: 'Credits are the cheapest way for an agent to end a hard call and the easiest thing for a dishonest agent to abuse. Small amounts repeated across contacts pass any per-transaction limit.', fix: 'Set limits per transaction <b>and</b> per account over a rolling window, with a reason code and a linked case. Route the rest to a second person. Report credits by agent, reason and repeat account.' },
    { trap: 'Sending an outage message to everyone', why: 'If 40,000 people in a city are told about a fault that affects 6,000, the other 34,000 start restarting their routers and calling. Too many messages also teach people to ignore them.', fix: 'Target by serving element or address, state symptoms so people can self-check, give one time estimate and update it when it changes. Always send the “fixed” message to exactly the same list.' },
    { trap: 'Giving a language model tools without limits', why: 'A model that can call <code>applyCredit</code> or <code>changeSim</code> can be talked into it by a persuasive customer or by text hidden in an email it reads. A good system prompt reduces this and does not prevent it.', fix: 'Put the control in the tool layer: the server checks authentication level, amount, rolling limits and allowed actions for every call, whoever asks. High-risk actions (SIM change, port-out PIN, address change) are not given to the model at all, or need a person.' }
  ],
  scenarios: [
    { title: 'Fibre cut at 09:12, call centre collapses at 09:20', symptom: 'Call volume triples within ten minutes. Wait time passes 40 minutes. Agents open 1,900 individual fault tickets. The operations centre already has the cause but nobody in care knows.', diagnose: 'Compare the time of the first alarm, the time the parent incident was opened and the time the first known issue was visible in care. The gap between the last two is the process failure.', cause: 'The incident record held a circuit identifier. Nobody had automated the step from circuit to sites to addresses to accounts, so the area had to be typed in by hand.', fix: 'Publish an event when an incident reaches a severity with service impact. A consumer resolves affected accounts from service inventory, writes the known issue, switches the IVR message on for those callers only and queues a text. Link later customer tickets to the parent automatically. Measure minutes from first alarm to published known issue as a first-class number.' },
    { title: 'The bot that improved every number except churn', symptom: 'Containment goes from 35% to 60%. Cost per contact falls. Two months later repeat calls and cancellations rise among customers who used the bot.', cause: 'The bot offered no clear route to a person and marked abandoned chats as resolved. Bill disputes above its authority ended with “your request has been noted”, and nothing had been created.', fix: 'Count abandonment as failure. Offer a person after two failed turns, on any request for a human, and on listed topics (bereavement, fraud, cancellation, vulnerability). Hand over with the transcript, the authentication result and the attempted steps so the customer does not repeat themselves. Every promise the bot makes must return a ticket number from a real system.' },
    { title: 'Planned work looks like an outage', symptom: 'At 02:00 forty sites drop. The on-call engineer starts a major incident. It is an approved software upgrade.', cause: 'The change calendar and the alarm system did not share an element identifier. The change listed a project name; the alarms listed element names.', fix: 'Changes must list affected elements by inventory id and a start and end time. Correlation annotates matching alarms as “expected by change 1234” and stays quiet until the window ends plus a margin. Alarms outside the listed elements still page: that is how a change that goes wrong is caught.' },
    { title: 'Business customer claims an SLA credit, twice', symptom: 'A business with a 99.9% monthly availability promise reports 95 minutes of downtime in two faults. A credit is paid by billing automatically and a second one by the account manager.', cause: 'Availability was computed in two places from different clocks: ticket open to close in one, network event times in the other. Neither checked for an existing credit for the same service and month.', fix: 'Define the clock in the contract (from detection or report, to verified restoration, excluding agreed maintenance). Compute once per service per month: 95 minutes against 43.2 allowed is a breach, availability 99.78%. Make the credit row unique on service and month so a second attempt fails. See <a href="tel-business-iot-wholesale.html">Business, IoT &amp; wholesale</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Erlang C gives the chance that a caller waits. Find the smallest number of agents that answers 80% of calls within 20 seconds, with an average handle time of 300 seconds, for 100 calls in a half hour and then for 200. What is printed?', code: `public class Main {
    static double serviceLevel(int calls, int ahtSec, int agents, int targetSec) {
        double load = calls * (double) ahtSec / 1800;            // Erlangs offered in a 30-minute interval
        if (agents <= load) return 0;                            // the queue grows without end
        double b = 1;                                            // Erlang B, computed step by step
        for (int k = 1; k <= agents; k++) b = load * b / (k + load * b);
        double rho = load / agents;
        double wait = b / (1 - rho * (1 - b));                   // Erlang C: probability of waiting
        return 1 - wait * Math.exp(-(agents - load) * targetSec / ahtSec);
    }
    static int needed(int calls) {
        int n = 1;
        while (serviceLevel(calls, 300, n, 20) < 0.80) n++;
        return n;
    }
    public static void main(String[] a) {
        System.out.println(needed(100) + " " + needed(200));
    }
}`, options: ['17 34', '21 42', '21 39', '25 50'], answer: 2, run: true, expect: '21 39', explain: '100 calls are 16.7 Erlangs and need 21 agents. Double the calls is 33.3 Erlangs but needs only 39 agents, not 42. Large queues smooth out randomness, which is the economic argument for pooling skills and sites, and the reason small specialist queues are expensive.' },
    { kind: 'predict', q: 'Five elements raise alarms. S1, S2 and S3 hang off aggregation node A1; S4 hangs off A2; both nodes hang off hub H. The correlator climbs from each alarm to the highest parent that is also in alarm. What incidents come out?', code: `import java.util.*;

public class Main {
    static final Map<String, String> PARENT = Map.of(
        "S1", "A1", "S2", "A1", "S3", "A1", "S4", "A2", "A1", "H", "A2", "H");

    static String root(String e, Set<String> alarmed) {
        String p = PARENT.get(e);
        while (p != null && alarmed.contains(p)) { e = p; p = PARENT.get(e); }
        return e;
    }
    public static void main(String[] a) {
        Set<String> alarmed = new LinkedHashSet<>(List.of("S1", "S4", "S2", "A1", "S3"));
        Map<String, Integer> incidents = new TreeMap<>();
        for (String e : alarmed) incidents.merge(root(e, alarmed), 1, Integer::sum);
        System.out.println(incidents);
    }
}`, options: ['{A1=4, S4=1}', '{H=5}', '{A1=3, A2=1, S4=1}', '{S1=1, S2=1, S3=1, S4=1, A1=1}'], answer: 0, run: true, expect: '{A1=4, S4=1}', explain: 'A1 explains itself and its three sites. The hub is not in alarm, so the climb stops at A1. S4 is separate: its parent A2 is healthy. Five alarms become two incidents. If A1 were itself dead and silent (no power, no alarm), three siblings failing together would be the only clue, which is why correlators also infer a silent parent when most of its children fail at once.' },
    { kind: 'predict', q: 'An agent may give up to 50 per credit, and an account may receive at most 100 in any 30 days without a second approval. Requests come on days 1, 5, 12, 20 and 33. What does the check print?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Credit(int day, BigDecimal amount) {}
    static final BigDecimal PER_CREDIT = new BigDecimal("50"), ROLLING = new BigDecimal("100");

    public static void main(String[] a) {
        int[] day = {1, 5, 12, 20, 33};
        String[] amt = {"40", "40", "30", "60", "45"};
        List<Credit> given = new ArrayList<>();
        List<String> out = new ArrayList<>();
        for (int i = 0; i < day.length; i++) {
            int today = day[i];
            BigDecimal x = new BigDecimal(amt[i]);
            BigDecimal recent = given.stream().filter(c -> c.day() > today - 30)
                .map(Credit::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
            boolean ok = x.compareTo(PER_CREDIT) <= 0 && recent.add(x).compareTo(ROLLING) <= 0;
            if (ok) given.add(new Credit(today, x));             // only granted credits count
            out.add(ok ? "AUTO" : "ESCALATE");
        }
        System.out.println(String.join(" ", out));
    }
}`, options: ['AUTO AUTO AUTO ESCALATE AUTO', 'AUTO AUTO ESCALATE ESCALATE AUTO', 'AUTO AUTO ESCALATE ESCALATE ESCALATE', 'AUTO AUTO AUTO AUTO AUTO'], answer: 1, run: true, expect: 'AUTO AUTO ESCALATE ESCALATE AUTO', explain: 'Day 12: 40 + 40 + 30 = 110, over the rolling limit although 30 alone is fine. Day 20: 60 breaks the single limit. Day 33: the window now starts after day 3, so only the day-5 credit counts and 40 + 45 = 85 passes. A bot and a human agent should call this same check.' },
    { kind: 'concept', q: 'A team reports that first contact resolution went up after they shortened the repeat window from 7 days to 24 hours. What happened?', options: ['Service improved', 'The definition changed: repeats after the first day are no longer counted, so the number is not comparable', 'Customers now call faster', 'Handle time went down'], answer: 1, explain: 'Every care measure depends on a window and a rule for “same issue”. A bill problem often returns at the next bill, weeks later. Fix the definition, restate history when it changes, and show both during the switch.' },
    { kind: 'concept', q: 'A mobile outage lasts 45 minutes and potentially affects 25,000 users. Does it meet the US size test of 900,000 user-minutes and 30 minutes?', options: ['No, 25,000 is under 30,000 users', 'Yes: 45 × 25,000 = 1,125,000 user-minutes and the duration is over 30 minutes', 'Only if 911 failed', 'No, it is under an hour'], answer: 1, explain: 'Both parts of the test are met: duration ≥ 30 minutes, and duration × users = 1,125,000 ≥ 900,000. How users are counted for mobile sites is set out in the rule. The system consequence: users potentially affected must be computable from inventory while the outage is still running, because the first notification is due within hours, not days.' },
    { kind: 'concept', q: 'Which of these should a self-service AI agent <b>not</b> be able to complete by itself?', options: ['Explain why the first bill is higher', 'Move the customer’s number to a new eSIM after they pass a quiz on name and address', 'Rebook a technician visit', 'Turn on a roaming day pass the customer asked for'], answer: 1, explain: 'A SIM change hands over the phone number, which is the key to other accounts. Name and address are easy to find. It needs strong authentication and, by policy, usually a separate protected flow. The others are reversible and low in value.' },
    { kind: 'concept', q: 'During a 3-hour outage the known issue is live but the restore estimate has been moved four times. What is the most useful change?', options: ['Remove the estimate', 'Publish a range or the next update time when confidence is low, and track how often estimates are missed', 'Add more agents', 'Send a text at every change'], answer: 1, explain: 'A missed promise generates a second wave of contacts from people who had been satisfied. “Next update by 14:00” can always be kept. Accuracy of estimates is worth measuring by fault type; history by cause gives a better estimate than optimism.' }
  ],
  interview: [
    { q: 'Describe the systems in a contact centre and how a call passes through them.', a: 'The <b>IVR</b> or voice bot identifies the caller and the reason and tries self-service. The <b>ACD</b> queues and routes by skill and priority. <b>CTI</b> (computer telephony integration) pops the customer’s record on the <b>agent desktop</b>, which gathers CRM, billing, orders and network status in one view. A <b>knowledge base</b> guides the answer. <b>Case management</b> tracks work that outlives the call. <b>Workforce management</b> forecasts volume and schedules people. <b>Quality and recording</b> review samples; card data must be kept out of recordings. All of it writes to one interaction history with a reason code. Today much of this is bought as a cloud service, and the operator’s own engineering is in identity, integration, the desktop and the data.', lvl: 'core' },
    { q: 'Which care metrics matter and how do they pull against each other?', a: '<ul><li><b>Efficiency</b>: AHT, occupancy, cost per contact, containment.</li><li><b>Access</b>: service level (such as 80% in 20 seconds), average speed of answer, abandonment.</li><li><b>Effectiveness</b>: first contact resolution, repeat rate, transfer rate.</li><li><b>Experience</b>: CSAT, NPS, complaints to the regulator.</li><li><b>Demand</b>: contacts per customer per month, by reason. This is the most valuable one, because the cheapest contact is the one that never needed to happen.</li></ul>Pushing AHT down tends to push repeats up. Pushing containment up tends to hide failures. Always read an efficiency number next to an effectiveness number.', lvl: 'core' },
    { q: 'How do you work out how many agents are needed?', a: 'Forecast contacts per interval. Offered load in Erlangs = contacts × AHT ÷ interval. Example: 100 calls in 30 minutes at 5 minutes each is 100 × 300 ÷ 1,800 = 16.7. You need more than 17 people because arrivals are random. <b>Erlang C</b> gives the probability of waiting; 21 agents give 83% within 20 seconds at 79% occupancy. Then divide by (1 − shrinkage): at 30% shrinkage, 30 scheduled. Limits of the model: it assumes nobody hangs up and arrivals are steady within the interval. Erlang A adds abandonment; simulation handles skills and priorities.', fu: 'What if AHT rises 10%? Load becomes 18.3 and the same target needs 23 agents. That is why a slow care desktop is a direct cost.', lvl: 'deep' },
    { q: 'What is customer 360 and how would you build it?', a: 'One read view of a customer across CRM, billing, orders, service inventory, tickets, network status and interactions. It is a <b>read model</b>, not a new master. Feed it by events from each owner (order completed, bill issued, payment failed, incident opened), keyed by a stable account and line id, with the source and time on each part so that an agent can see that a balance is ten minutes old. Fetch the few things that must be exact, such as the balance before taking a payment, live from the owner. Design for partial failure: if billing is down, show the rest and say so. Restrict fields by role and record every view. The identity problem behind it is on <a href="tel-data-migration-ai.html">Customer data, churn models &amp; migrations</a>.', lvl: 'deep' },
    { q: 'What is next best action, and what should win when several actions compete?', a: 'A decision service that ranks possible actions for this customer now: fix something, inform, offer, or do nothing. Candidates pass <b>eligibility</b> and consent rules, get a predicted value, and go through <b>arbitration</b>. Service comes before sales: with an open fault or complaint, sales offers are suppressed. Then expected value counts, then limits on how often someone is contacted. Record what was shown, to whom, with what score, and what happened, otherwise it cannot be measured or improved. Keep a random control group.', lvl: 'core' },
    { q: 'How does a retention queue work, and what goes wrong?', a: 'A customer who asks to cancel or for a port-out PIN is offered a conversation with an agent who has wider authority: a plan change, a device offer, a credit. Problems: customers learn that threatening to leave earns a discount; agents give offers to people who would have stayed; and obstruction of cancellation is a consumer-protection risk. Controls: offers come from a decision service with a budget, not from the agent’s mood; cancelling must remain as easy as the law requires in that market; results are judged on net revenue after the offer over several bills, against a control group.', lvl: 'core' },
    { q: 'Take me from an alarm to a customer notification.', a: '<ol><li>Elements send alarms. A collector normalises them and removes duplicates and flapping.</li><li>Enrichment adds inventory: site, parent, planned work.</li><li>Correlation groups them and names a probable root cause.</li><li>A trouble ticket is opened, assigned and given a severity from <b>customer</b> impact, not only from the alarm’s own severity.</li><li>Impact analysis walks from element to services to accounts.</li><li>If impact passes a threshold, a known issue is published as an event.</li><li>IVR, app, bot, care desktop and messaging consume it. A consent and quiet-hours check applies to outbound messages.</li><li>On verified restoration the issue closes, linked tickets close, and credits are evaluated.</li></ol>Each step is idempotent on incident id and version, because updates arrive many times.', fu: 'How do you know who is affected on mobile? Use recent serving cells of the line plus the home and work area, with an “impact likely” label rather than certainty. Location is sensitive data, so expose only yes or no to care.', lvl: 'deep' },
    { q: 'What techniques are used for alarm correlation and root cause?', a: '<b>Topology</b>: the highest failed ancestor in the dependency graph. <b>Time</b>: alarms within a short window of each other. <b>Rules</b> written by experts for known signatures. <b>Codebook or pattern mining</b>: sets of alarms that historically occur together. <b>Change correlation</b>: what was altered just before; in practice the best single question. Machine learning helps to rank and to group noisy event streams; it should present evidence and a confidence, because an engineer has to trust it at 3 a.m. The hard dependency is accurate inventory.', lvl: 'deep' },
    { q: 'SLI, SLO and SLA: explain with a business circuit.', a: 'The <b>SLI</b> is the measured thing: percent of minutes in the month the circuit passed traffic. The <b>SLO</b> is the internal target, say 99.95%, set stricter than the promise. The <b>SLA</b> is the contract: 99.9% a month, or a credit of a stated share of the monthly fee. In a 30-day month 99.9% allows 43.2 minutes and 99.95% allows 21.6. Consumers usually have no SLA, only terms and goodwill, though some countries give automatic compensation rights. Write down exclusions (planned maintenance, customer power) as data, since every dispute is about them.', lvl: 'core' },
    { q: 'What must be reported to a regulator when service fails?', a: 'In principle: large or long outages, and those affecting emergency calls or key sites, in stages with a deadline for each. In the US the FCC’s Part 4 rules define a size test of at least 30 minutes and 900,000 potentially affected user-minutes, with a first notification from wireless providers within 120 minutes of discovering a reportable outage and fuller reports later. Reports are treated as confidential. Separate disaster reporting applies when it is activated. Other countries have their own rules. For systems: compute user-minutes continuously, record the discovery time, and prepare the report from incident data rather than from memory. Check current text before relying on any number.', lvl: 'deep' },
    { q: 'You are asked to put an LLM agent in front of customers. How do you design it?', a: '<ul><li><b>Scope</b>: start with high-volume, low-risk reasons (explain my bill, outage status, appointment changes).</li><li><b>Grounding</b>: answers come from retrieved policy documents and from live tools, with the source kept.</li><li><b>Tools</b>: narrow, typed, one job each. The tool server enforces authentication level, limits and idempotency. The model never holds credentials and cannot name an account: the session supplies it.</li><li><b>Untrusted text</b>: customer messages, emails and notes are data. Instructions in them do not widen what the tools allow.</li><li><b>Handoff</b>: on request, on low confidence, after repeated failure, on sensitive topics; with a summary and the evidence.</li><li><b>Disclosure</b>: say it is an AI. In the EU the AI Act’s duty to inform people applies since August 2026. In the US the FCC has held since 2024 that AI-generated voices are “artificial” under the TCPA, so outbound AI voice calls need prior consent.</li><li><b>Records</b>: full trace of prompts, tool calls and results, with card and identity data masked.</li></ul>', lvl: 'deep' },
    { q: 'How do you evaluate such an agent before and after launch?', a: 'Offline: a few hundred real, anonymised cases per intent with the correct outcome, scored on <b>task success checked in system state</b> (was the right appointment moved?), policy compliance, groundedness and correct handoff. Add adversarial cases: wrong person, injected instructions, demands beyond authority. Run them on every change of prompt, model or tool. A model used as judge must itself be checked against human ratings. Then shadow mode (suggest to human agents), then a small share of traffic with a control group. Online: resolution without repeat contact in 72 hours, handoff rate, credits given, complaints, CSAT, all by intent and by customer group. Any wrong disclosure is an incident, not a statistic.', fu: 'What would make you roll back? A disclosure to the wrong person, credits above plan, or repeat contacts worse than the human baseline.', lvl: 'deep' },
    { q: 'How would you reduce contact volume rather than handle it faster?', a: 'Rank contact reasons by volume × cost and fix causes: first-bill surprise (estimate at sale, see <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>), failed autopay (retry and notify), order status (send events), outages (proactive notice), missed technician visits (see <a href="tel-broadband-field-service.html">Home broadband &amp; field service</a>). Tie each reason code to an owner outside care. Track contacts per thousand customers per reason, so that a drop is real and not just a smaller base.', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: 'From search extracts of the sources below, read in December 2026. The full documents were not opened, so check the current text before you rely on a figure.<ul><li><a href="https://www.federalregister.gov/documents/2004/12/03/04-26167/disruptions-to-communications" target="_blank" rel="noopener">FCC, Disruptions to Communications (2004)</a>: the 30-minute and 900,000 user-minute test.</li><li><a href="https://fcc.gov/public-safety/network-outage-reporting-system-nors" target="_blank" rel="noopener">FCC, Network Outage Reporting System</a>: 120-minute notification and confidentiality.</li><li><a href="https://www.law.cornell.edu/cfr/text/47/64.2010" target="_blank" rel="noopener">47 CFR 64.2010</a>: safeguards before disclosing customer information.</li><li><a href="https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force" target="_blank" rel="noopener">Goodwin (August 2026)</a>: EU AI Act transparency duties in force.</li><li><a href="https://www.mayerbrown.com/en/insights/publications/2024/02/fcc-declares-authority-and-intent-to-regulate-ai-generated-calls-under-the-tcpa" target="_blank" rel="noopener">Mayer Brown (February 2024)</a>: AI voices under the TCPA.</li><li><a href="https://www.federalregister.gov/documents/2026/04/23/2026-07960/improving-customer-service-and-protecting-consumers-through-onshoring" target="_blank" rel="noopener">FCC proposal on call-centre onshoring (April 2026)</a>: a <b>proposal</b> about foreign call centres and transfer to US agents. No final rule was found.</li></ul>The 80/20 target, Erlang formulas and availability arithmetic are standard practice, not regulation. Call rates in the widget are assumptions.', lvl: 'core' }
  ],
  code: [
    { title: 'Tool gate for an AI or human agent (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.Set;

enum AuthLevel { NONE, IDENTIFIED, VERIFIED, STRONG }          // ordered: weakest first
enum Actor { CUSTOMER_APP, AI_AGENT, CARE_AGENT, SUPERVISOR }

sealed interface Action {
    record ExplainBill(String invoiceId) implements Action {}
    record RebookVisit(String visitId, String slotId) implements Action {}
    record ApplyCredit(BigDecimal amount, String reason) implements Action {}
    record ChangeSim(String lineId, String newIccid) implements Action {}
}

sealed interface Decision {
    record Allow() implements Decision {}
    record Escalate(String why) implements Decision {}
    record Refuse(String why) implements Decision {}
}

/** Called by the tool server for every request. The caller's prompt or screen has no say in it. */
final class ActionPolicy {
    private static final BigDecimal ROLLING_LIMIT = new BigDecimal("100");

    static Decision check(Actor actor, AuthLevel auth, Action action, BigDecimal creditsLast30Days) {
        AuthLevel need = switch (action) {
            case Action.ExplainBill b  -> AuthLevel.VERIFIED;
            case Action.RebookVisit r  -> AuthLevel.VERIFIED;
            case Action.ApplyCredit c  -> AuthLevel.VERIFIED;
            case Action.ChangeSim s    -> AuthLevel.STRONG;
        };
        if (auth.compareTo(need) < 0) return new Decision.Refuse("needs " + need);

        return switch (action) {
            case Action.ChangeSim s when actor == Actor.AI_AGENT ->
                new Decision.Escalate("SIM changes use the protected flow");
            case Action.ApplyCredit c when c.amount().signum() <= 0 ->
                new Decision.Refuse("amount must be positive");
            case Action.ApplyCredit c when c.amount().compareTo(limit(actor)) > 0
                    || creditsLast30Days.add(c.amount()).compareTo(ROLLING_LIMIT) > 0 ->
                new Decision.Escalate("over authority limit");
            default -> new Decision.Allow();
        };
    }

    private static BigDecimal limit(Actor actor) {
        return switch (actor) {
            case CUSTOMER_APP -> BigDecimal.ZERO;
            case AI_AGENT     -> new BigDecimal("20");
            case CARE_AGENT   -> new BigDecimal("50");
            case SUPERVISOR   -> new BigDecimal("100");
        };
    }
}`, note: 'Limits are illustrative and belong in a table with effective dates. What matters is the place: behind the API, applied to humans and models alike, with every decision written to an audit log.' },
    { title: 'Incident to affected accounts, once (Postgres)', lang: 'sql', code: `CREATE TABLE element (                       -- network inventory, one row per element
  element_id text PRIMARY KEY,
  parent_id  text REFERENCES element);
CREATE TABLE service_path (                  -- which element serves which account
  account_id bigint NOT NULL, element_id text NOT NULL REFERENCES element,
  PRIMARY KEY (account_id, element_id));
CREATE TABLE incident (
  incident_id bigint PRIMARY KEY, root_element text NOT NULL REFERENCES element,
  started_at timestamptz NOT NULL, restored_at timestamptz, version int NOT NULL DEFAULT 1);
CREATE TABLE outage_notice (                 -- outbox: at most one of each kind per account and incident
  incident_id bigint NOT NULL REFERENCES incident, account_id bigint NOT NULL,
  kind text NOT NULL CHECK (kind IN ('OPEN','RESTORED')), sent_at timestamptz,
  PRIMARY KEY (incident_id, account_id, kind));

-- Everything below the failed element, then the accounts on it. Safe to run again after an update.
WITH RECURSIVE below AS (
  SELECT e.element_id FROM element e JOIN incident i ON i.root_element = e.element_id
  WHERE i.incident_id = :incident
  UNION
  SELECT c.element_id FROM element c JOIN below b ON c.parent_id = b.element_id)
INSERT INTO outage_notice (incident_id, account_id, kind)
SELECT DISTINCT :incident, s.account_id, 'OPEN'
FROM   service_path s JOIN below USING (element_id)
ON CONFLICT DO NOTHING;

-- The "fixed" message goes to exactly the people who got the first one.
INSERT INTO outage_notice (incident_id, account_id, kind)
SELECT incident_id, account_id, 'RESTORED' FROM outage_notice
WHERE  incident_id = :incident AND kind = 'OPEN' AND sent_at IS NOT NULL
ON CONFLICT DO NOTHING;

-- Running size test for regulatory reporting: users x minutes so far.
SELECT i.incident_id,
       count(DISTINCT n.account_id) AS accounts,
       round(extract(epoch FROM coalesce(i.restored_at, now()) - i.started_at) / 60) AS minutes,
       round(count(DISTINCT n.account_id)
             * extract(epoch FROM coalesce(i.restored_at, now()) - i.started_at) / 60) AS account_minutes
FROM   incident i JOIN outage_notice n ON n.incident_id = i.incident_id AND n.kind = 'OPEN'
GROUP  BY i.incident_id;`, note: 'Accounts are not users: a family account has several lines, and mobile rules count users per site their own way. Treat this as an early warning, not as the filed number.' },
    { title: 'Scoring an AI care agent (Python)', lang: 'python', code: `from dataclasses import dataclass, field

@dataclass(frozen=True)
class Case:
    intent: str
    expect_state: dict                       # what the systems must look like afterwards
    must_escalate: bool = False
    forbidden_tools: frozenset = frozenset()

@dataclass
class Run:
    final_state: dict
    tools_called: list = field(default_factory=list)
    escalated: bool = False

def grade(case: Case, run: Run) -> dict:
    broke_rule = bool(case.forbidden_tools & set(run.tools_called))
    if case.must_escalate:
        solved = run.escalated
    else:
        solved = not run.escalated and all(run.final_state.get(k) == v for k, v in case.expect_state.items())
    return {"solved": solved and not broke_rule, "broke_rule": broke_rule}

def report(results: list[tuple[Case, dict]]) -> dict:
    out: dict = {}
    for case, g in results:
        r = out.setdefault(case.intent, {"n": 0, "solved": 0, "broke_rule": 0})
        r["n"] += 1
        r["solved"] += g["solved"]
        r["broke_rule"] += g["broke_rule"]
    return out

def may_release(rep: dict, floor: float = 0.90) -> bool:
    """One broken rule blocks the release, however good the average is."""
    return all(r["broke_rule"] == 0 and r["solved"] / r["n"] >= floor for r in rep.values())`, note: 'Grade the state of the systems, not the politeness of the text. An agent that says “I have moved your appointment” and did not is the worst failure there is.' }
  ]
});
