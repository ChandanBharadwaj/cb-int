IA.register({
  track: 'domain',
  slug: 'tel-network-for-engineers',
  title: 'The network for app engineers',
  tagline: 'A mobile network is a <b>radio network</b> that carries bits to and from phones and a <b>core</b> that decides who may connect, gives them an IP address, applies the plan’s rules and counts usage. In 5G the core is a set of <b>microservices talking HTTP/2</b>. IT systems never touch the radio; they touch the core’s subscriber data, policy and charging.',
  tldr: {
    problem: 'Application engineers in telecom provision “the network” through an adapter and receive usage and events from it, yet many cannot name the function that authenticates a SIM, the one that assigns the IP address or the one that slows a customer down after 50 GB. Without that, provisioning errors and network incidents are unreadable.',
    model: 'Two planes. The <b>control plane</b> sets things up: registration, authentication, session creation, policy. The <b>user plane</b> carries the customer’s packets. In 4G (the EPC) the functions are MME, HSS, SGW, PGW and PCRF. In 5G they are AMF, UDM, SMF, UPF and PCF, cleanly split so the user plane (UPF) can scale and be placed separately. A commercial plan becomes a <b>subscriber profile</b> (in HSS/UDM) plus <b>policy rules</b> (from PCRF/PCF) enforced on the gateway (PGW/UPF).',
    hook: 'Three questions cover most incidents: can the device <b>register</b> (radio, AMF/MME, subscriber data)? Can it get a <b>data session</b> (SMF/PGW, APN/DNN, IP pool)? Is the session getting the <b>right treatment</b> (policy, QoS, charging)?',
    facts: [
      { v: 'MME→AMF · PGW→SMF+UPF', l: 'the 4G-to-5G mapping: HSS becomes UDM (with AUSF and UDR), PCRF becomes PCF, and the gateways split into SMF (control) and UPF (user plane)' },
      { v: 'QCI / 5QI 1 and 9', l: 'standard QoS classes: 1 is conversational voice with a guaranteed bit rate, 9 is the default best-effort class for internet data' },
      { v: 'HTTP/2', l: 'transport of the 5G core’s service-based interfaces: network functions expose REST-style APIs and find each other through the NRF' }
    ]
  },
  intro: {
    what: 'The network has three parts. The <b>radio access network</b> (RAN): antennas and base stations at cell sites. <b>Transport</b>: fibre and microwave links that carry traffic from the sites (backhaul). The <b>core</b>: software, increasingly running as containers in the operator’s own cloud, that authenticates subscribers, manages mobility and sessions, enforces policy and connects to the internet and to other operators.',
    analogy: { icon: '✈️', title: 'An airport', text: 'Check-in and passport control verify who you are and whether you may travel: the control plane (AMF, UDM). The gate agent assigns your seat: the SMF giving you an IP address. The aircraft carries you: the user plane (UPF). Ticket rules decide whether you sit in business or economy and how much baggage is free: policy (PCF). The runway is the radio: scarce, shared, and where congestion shows first.' },
    steps: [
      { t: 'Radio connection', d: 'The phone finds a cell on a frequency band it supports and connects to the base station: an <b>eNodeB</b> in 4G, a <b>gNodeB</b> in 5G. Lower bands reach further; mid band carries far more data.' },
      { t: 'Registration and authentication', d: 'The base station forwards the request to the <b>AMF</b> (4G: <b>MME</b>). It fetches authentication data from the <b>UDM</b> (4G: <b>HSS</b>). The network and the SIM prove to each other that they hold the same secret key, without ever sending it.' },
      { t: 'Data session', d: 'The phone asks for a session to a named data network: the <b>DNN</b> (4G: <b>APN</b>), such as the internet or IMS for voice. The <b>SMF</b> (4G: <b>PGW</b>) allocates an IP address and selects a <b>UPF</b> to carry the traffic.' },
      { t: 'Policy and charging', d: 'The SMF asks the <b>PCF</b> (4G: <b>PCRF</b>) for the rules for this subscriber: QoS, speed limits, what to count. It also opens a charging session. See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.' },
      { t: 'Packets flow', d: 'Traffic runs phone → base station → UPF → internet inside tunnels. The UPF enforces the rules and meters volume.' },
      { t: 'Mobility', d: 'As the phone moves, the session is handed over between cells and the tunnel is re-pointed. The IP address stays. Abroad, a visited network provides the radio and the home network usually still provides the session.' }
    ],
    widget: 'tel-network-for-engineers-intro',
    terms: [
      ['RAN', 'Radio access network: base stations and antennas. eNodeB (4G), gNodeB (5G).'],
      ['core', 'The central functions for subscribers, sessions, policy and routing. EPC in 4G, 5GC in 5G.'],
      ['control plane / user plane', 'Signalling that sets up and manages connections, versus the customer’s actual data packets.'],
      ['APN / DNN', 'Access point name (4G) or data network name (5G): which network a session connects to, for example internet or ims.'],
      ['bearer / QoS flow', 'A stream of packets with one quality-of-service treatment. A 4G bearer; a 5G QoS flow inside a PDU session.'],
      ['NSA / SA', '5G non-standalone uses 5G radio anchored on the 4G core. Standalone uses the 5G core and unlocks slicing and other 5G-only features.'],
      ['IMS', 'IP Multimedia Subsystem: the SIP-based system that delivers voice (VoLTE, VoNR), Wi-Fi calling and RCS messaging.'],
      ['network slice', 'A logical end-to-end network with its own resources and policy on shared infrastructure, identified by an S-NSSAI.']
    ]
  },
  visual: {
    title: 'A data session through the core, in 4G and in 5G',
    caption: 'Switch between 4G and 5G and step through the six stages of a session. The highlighted boxes are the functions working in that step. Watch three roles in particular: who <b>authenticates</b> the SIM, who <b>assigns the IP address</b>, and who <b>enforces the throttle</b> once the plan’s data threshold is reached. In 5G the control and user plane boxes are separate; in 4G the gateways do both.'
  },
  gotchas: [
    { trap: 'Saying “5G” as if it were one thing', why: 'Non-standalone 5G uses new radio with the 4G core: faster, but the session, policy and charging are still EPC. Standalone 5G uses the 5G core. Slicing, the service-based architecture and SUCI privacy only exist in standalone. A phone can show a 5G icon in either.', fix: 'Always say NSA or SA. In systems, record the radio access type and core type per session; rating, policy and analytics may differ.' },
    { trap: 'Assuming provisioning changes take effect immediately', why: 'The subscriber database is updated at once, but an existing session keeps the policy it was created with until the PCF pushes an update or the session is re-established. A plan change that “did not work” often just needs the session to be refreshed.', fix: 'For changes that must apply now, trigger a policy re-evaluation (the provisioning flow notifies the PCF, which updates the session). Test both new-session and in-session behaviour.' },
    { trap: 'Treating the phone’s IP address as an identity', why: 'Mobile IPv4 addresses are private and shared behind carrier-grade NAT; one public address serves many subscribers at once. IPv6 prefixes change between sessions. An IP alone identifies nobody.', fix: 'Identify subscribers by IMSI or MSISDN from the session record. Where IP must be mapped back (lawful requests, abuse), a NAT log with address, port and time is needed.' },
    { trap: 'Mixing up deprioritisation and throttling', why: '<b>Throttling</b> caps the speed at a fixed rate, for example hotspot data at 600 kbps after its allowance. <b>Deprioritisation</b> lowers scheduling priority at the radio only when the cell is congested; on an empty cell the customer notices nothing.', fix: 'Model them as different policy outcomes: a rate limit on the session versus a different QoS priority. Customer messages and care scripts must use the right one.' },
    { trap: 'Thinking voice is just another app', why: 'Voice over LTE/NR runs on IMS with its own DNN, a guaranteed-bit-rate QoS flow, emergency-call handling and lawful-intercept duties. A line can have working data and broken voice because IMS registration failed or the device is not certified for the operator’s VoLTE. With 2G and 3G shut down there is no fallback.', fix: 'Provision and monitor voice separately: IMS subscription data, IMS registration success, call set-up success. Check device capability at activation.' },
    { trap: 'Ignoring where traffic breaks out when roaming', why: 'With <b>home routing</b> the traveller’s packets tunnel back to the home network before reaching the internet: home policy and charging apply, latency is higher, and the IP address is from the home country. With <b>local breakout</b> the visited network handles it.', fix: 'Know which model each roaming agreement uses. It decides who meters, which records exist and where content filtering applies.' }
  ],
  scenarios: [
    { title: 'New lines activate but have no data', symptom: 'For two hours, newly activated lines can call but have no mobile data. Existing customers are fine.', diagnose: 'Registration succeeds; session establishment fails with a subscription-related cause. Compare the subscriber profile of a failing line with a working one in the subscriber database.', cause: 'A catalog release introduced a plan whose provisioning template referred to a data network profile that had not yet been created in the subscriber database. Voice (IMS) was in the template; the internet DNN was not attached.', fix: 'Roll the template back and re-provision affected lines with the original idempotency keys. Add a post-activation check that reads the profile back from the network and verifies each expected DNN and policy id. See fallout handling in <a href="tel-bss-oss.html">BSS &amp; OSS</a>.' },
    { title: 'Customers throttled on day one of the cycle', symptom: 'Unlimited-plan customers complain of slow hotspot speeds right after their bill date.', cause: 'The usage counter that drives the hotspot throttle is reset by an event from billing at cycle close. For one bill cycle the reset events were delayed by a queue backlog, so the policy function kept applying last cycle’s “allowance used” state.', fix: 'Make the counter period-aware: store the cycle start with the counter and treat a counter from an earlier period as zero, so correctness does not depend on a timely reset event. Replay the delayed events; they are idempotent by subscriber and period.' },
    { title: 'An outage that looks like a billing problem', symptom: 'Care sees a spike of “my prepaid data stopped but I have balance” contacts.', cause: 'The charging function was reachable but slow. Quota requests timed out, the session management function applied its failure handling and terminated sessions. The fault was in the charging path, not in the balance.', fix: 'Monitor the control-plane dependencies per interface: success rate and latency of policy and charging requests, not only radio KPIs. Define failure handling deliberately (a short grace quota). Publish a known-issue event so care shows a banner.' },
    { title: 'Stadium congestion', symptom: 'At a large event customers have full signal and nothing loads. Home internet customers nearby also slow down.', cause: 'Coverage is fine; capacity on the sectors is exhausted. Everyone shares the same spectrum. Fixed wireless users, heavy by nature, are scheduled at lower priority and suffer first, as designed.', fix: 'Short term: temporary cells and added carriers. Long term: more mid-band and small cells. For systems: capacity data must feed fixed-wireless sales eligibility, and care tools should show congestion as a known condition.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A plan gives 50 GB of premium data per cycle, then deprioritises, and 5 GB of full-speed hotspot, then limits hotspot to 600 kbps. The counters after each of three days are shown. What does the policy decision print?', code: `public class Main {
    record Counters(int totalGb, int hotspotGb) {}

    static String decide(Counters c) {
        String priority = c.totalGb() > 50 ? "DEPRIORITISED" : "PREMIUM";
        String hotspot = c.hotspotGb() >= 5 ? "600kbps" : "FULL";
        return priority + "/" + hotspot;
    }
    public static void main(String[] a) {
        Counters[] days = { new Counters(20, 2), new Counters(50, 5), new Counters(56, 5) };
        StringBuilder sb = new StringBuilder();
        for (Counters c : days) sb.append(decide(c)).append(' ');
        System.out.println(sb.toString().trim());
    }
}`, options: ['PREMIUM/FULL PREMIUM/FULL DEPRIORITISED/600kbps', 'PREMIUM/FULL PREMIUM/600kbps DEPRIORITISED/600kbps', 'PREMIUM/FULL DEPRIORITISED/600kbps DEPRIORITISED/600kbps', 'PREMIUM/FULL PREMIUM/FULL PREMIUM/FULL'], answer: 1, run: true, expect: 'PREMIUM/FULL PREMIUM/600kbps DEPRIORITISED/600kbps', explain: 'Two independent counters, two different consequences. On day two the hotspot allowance is exhausted (a hard speed cap) while phone data is still premium: exactly 50 GB is not yet over the threshold. On day three phone data is deprioritised, which only matters in a congested cell. Boundary conditions (&gt; versus ≥) come from the plan’s wording.' },
    { kind: 'predict', q: 'From one hour of counters, print the registration success rate in percent, the session drop rate in percent, and how many seconds a 100 MB download takes at a 600 kbps throttle.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal pct(long part, long whole) {
        return BigDecimal.valueOf(part).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(whole), 2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        long attempts = 20_000, success = 19_940;
        long sessions = 50_000, dropped = 125;
        long megabytes = 100, kbps = 600;
        long seconds = megabytes * 8 * 1000 / kbps;         // 1 MB = 8,000 kilobits (decimal units)
        System.out.println(pct(success, attempts) + " " + pct(dropped, sessions) + " " + seconds);
    }
}`, options: ['99.70 0.25 1333', '99.70 2.50 166', '0.30 0.25 1333', '99.97 0.25 13'], answer: 0, run: true, expect: '99.70 0.25 1333', explain: '19,940 of 20,000 is 99.70%. 125 of 50,000 is 0.25%. 100 MB is 800,000 kilobits; at 600 kbps that is 1,333 seconds, about 22 minutes. The same file at 100 Mbps takes 8 seconds, which is why a throttle is so noticeable.' },
    { kind: 'predict', q: 'Map each 4G function to its closest 5G counterpart and print the result for three lookups.', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<String, String> to5g = new LinkedHashMap<>();
        to5g.put("MME", "AMF");
        to5g.put("HSS", "UDM+AUSF");
        to5g.put("PCRF", "PCF");
        to5g.put("SGW", "SMF+UPF");
        to5g.put("PGW", "SMF+UPF");
        List<String> ask = List.of("PGW", "HSS", "eNodeB");
        StringBuilder sb = new StringBuilder();
        for (String f : ask) sb.append(f).append("->").append(to5g.getOrDefault(f, "gNodeB (RAN, not core)")).append("; ");
        System.out.println(sb.toString().trim());
    }
}`, options: ['PGW->SMF+UPF; HSS->UDM+AUSF; eNodeB->gNodeB (RAN, not core);', 'PGW->AMF; HSS->PCF; eNodeB->UPF;', 'PGW->UPF; HSS->UDM; eNodeB->AMF;', 'PGW->SMF+UPF; HSS->AMF; eNodeB->null;'], answer: 0, run: true, expect: 'PGW->SMF+UPF; HSS->UDM+AUSF; eNodeB->gNodeB (RAN, not core);', explain: 'The gateways split: session control goes to the SMF, packet forwarding to the UPF. The HSS becomes the UDM (subscription data, with storage in the UDR) and the AUSF (authentication). The base station is radio, not core.' },
    { kind: 'concept', q: 'Which 5G function allocates the device’s IP address for a data session?', options: ['AMF', 'SMF', 'UDM', 'NRF'], answer: 1, explain: 'The session management function creates the PDU session, allocates the address (or delegates to an external server) and programs the UPF. The AMF handles registration and mobility and never sees user data.' },
    { kind: 'concept', q: 'A customer changes to a plan with a higher hotspot allowance. Their hotspot stays slow until they toggle airplane mode. Why?', options: ['The phone caches the plan', 'The existing session kept its old policy; a new session fetched the new profile. The change flow did not trigger a policy update on the active session', 'The billing cycle has not ended', 'The SIM needs replacing'], answer: 1, explain: 'Subscriber data changed, but the running session was not told. The provisioning flow should notify the policy function so it pushes updated rules to the SMF and UPF for the live session.' },
    { kind: 'concept', q: 'What does a network exposure API such as a CAMARA “SIM swap” check give an application?', options: ['The customer’s location history', 'Whether, and how recently, the SIM behind a phone number was changed, so a bank can distrust a one-time code sent to a freshly swapped number', 'The IMEI of the device', 'Free data for the app'], answer: 1, explain: 'Operators expose selected network facts through standard APIs (the CAMARA project and the GSMA Open Gateway initiative). A recent SIM change is a strong fraud signal. See <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.' },
    { kind: 'concept', q: 'Why does mid-band spectrum matter so much for 5G?', options: ['It is free', 'It offers wide channels (high capacity) with propagation good enough to cover towns from existing sites', 'It travels further than low band', 'It is the only band phones support'], answer: 1, explain: 'Low band gives coverage but narrow channels. High band gives huge capacity over a few hundred metres. Mid band is the practical middle and carries most 5G traffic.' }
  ],
  interview: [
    { q: 'Trace a data session from phone to internet.', a: 'Phone → base station over radio → transport to the core. Control plane: the AMF (MME in 4G) registers the device and authenticates it using data from the UDM (HSS). The SMF (PGW) creates the session for the requested DNN (APN), gets rules from the PCF (PCRF), allocates an IP address and programs a UPF. User plane: packets travel in a GTP tunnel from base station to UPF, which applies QoS and limits, counts volume, performs NAT if needed and forwards to the internet.', lvl: 'core' },
    { q: 'Map the 4G core functions to 5G.', a: '<ul><li><b>MME → AMF</b>: registration, mobility, signalling anchor.</li><li><b>HSS → UDM, UDR, AUSF</b>: subscription data, its storage, authentication.</li><li><b>SGW and PGW, control part → SMF</b>: session management, IP allocation.</li><li><b>SGW and PGW, user part → UPF</b>: packet forwarding, enforcement, metering.</li><li><b>PCRF → PCF</b>: policy decisions.</li><li><b>OCS and offline charging → CHF</b>: one converged charging function.</li><li><b>SCEF → NEF</b>: exposing capabilities to applications.</li><li><b>New: NRF</b>: service registration and discovery, replacing static configuration and DNS-based selection.</li></ul>', lvl: 'core' },
    { q: 'What is the service-based architecture?', a: 'In the 5G core, control-plane functions are services that register with the <b>NRF</b> and call each other over <b>HTTP/2</b> with JSON bodies and OAuth-style tokens, instead of fixed point-to-point Diameter or GTP-C links. It lets functions be deployed as cloud-native microservices, scaled independently and upgraded in place. For an app engineer it looks familiar: service discovery, REST resources, subscriptions and notifications. The user plane (UPF) is not service-based; the SMF controls it with PFCP.', lvl: 'deep' },
    { q: 'How does a plan feature become network behaviour?', a: 'Take “50 GB premium data, then deprioritised; 5 GB hotspot, then 600 kbps”. The catalog maps the plan to a policy profile id and counters. Provisioning writes the profile reference into the subscriber data. At session set-up the PCF reads it and returns rules to the SMF: QoS class and priority, a tethering rule, usage monitoring keys. The UPF meters; when a counter crosses a threshold the PCF (or the charging system) is notified and pushes a changed rule: lower priority, or a rate limit on tethered traffic. The customer gets a text because the same threshold event goes to notifications.', fu: 'Where does the counter live? In the policy function’s own data or in the charging system; either way it must be per subscriber and per bill cycle.', lvl: 'deep' },
    { q: 'How is a subscriber authenticated?', a: 'A secret key K is stored in the SIM and in the home network’s authentication function, and never leaves either. The home network generates a random challenge and an authentication token; the SIM verifies the token (so the device knows the network is genuine), computes a response from the challenge and K, and the network compares it with the expected value. Session keys derived in the same step encrypt and integrity-protect the traffic. This is AKA: EPS-AKA in 4G, 5G-AKA in 5G. In 5G the permanent identity is also sent encrypted (SUCI).', lvl: 'deep' },
    { q: 'What are QCI and 5QI?', a: 'Standard labels for QoS treatment. Each value defines resource type (guaranteed bit rate or not), priority, packet delay budget and error rate. Examples: <b>1</b> conversational voice (guaranteed), <b>5</b> IMS signalling, <b>9</b> default best-effort data. In 4G a bearer carries one QCI; in 5G a PDU session contains QoS flows, each with a 5QI. Plans and policies influence these; a premium tier may get a higher scheduling priority within the best-effort classes.', lvl: 'core' },
    { q: 'How does voice work on 4G and 5G?', a: 'As voice over IP through the <b>IMS</b>. The phone opens a session to the IMS DNN, registers with SIP, and calls are set up with SIP signalling while the media runs on a dedicated guaranteed-bit-rate flow. That is VoLTE on 4G and VoNR on 5G standalone. Wi-Fi calling reaches the same IMS through a secure tunnel over any internet connection. SMS is delivered over IMS or signalling; RCS is the richer successor. Because 2G and 3G networks have been shut down in the US, a device without working VoLTE has no voice service at all.', lvl: 'core' },
    { q: 'What is network slicing?', a: 'Running several logical networks on shared infrastructure, each with its own policy, QoS and possibly dedicated functions, identified by an S-NSSAI. A device can use different slices for different traffic. It needs the standalone 5G core. Uses: an enterprise or public-safety slice, fixed wireless separated from phone traffic, a paid higher-priority tier. For BSS it means slices become products that must be catalogued, ordered, provisioned and charged; see private networks and slices on <a href="tel-business-iot-wholesale.html">Business, IoT &amp; wholesale</a>.', lvl: 'deep' },
    { q: 'What do application engineers actually integrate with?', a: '<ul><li><b>Provisioning</b>: an activation layer in front of the subscriber database and policy function, sometimes vendor APIs, sometimes standard interfaces.</li><li><b>Subscriber data</b>: reads of profile and state for care and diagnostics.</li><li><b>Policy and charging</b>: counters, thresholds, notifications.</li><li><b>Usage</b>: charging records through mediation.</li><li><b>Events</b>: device change (new IMEI), roaming start, SIM status.</li><li><b>Exposure APIs</b>: CAMARA-style number verification, SIM swap, device location, quality on demand, offered to third parties through the NEF and an API gateway.</li><li><b>Assurance</b>: alarms, KPIs and trouble tickets for outage correlation.</li></ul>', lvl: 'core' },
    { q: 'How does fixed wireless access differ from a phone line technically?', a: 'It is a data-only subscription in a stationary gateway with better antennas, using the same radio and core. Differences: much higher usage per line, so it is sold only where sectors have spare capacity; it is tied to a service address; it usually gets a lower scheduling priority than phones under congestion; and it needs address-based eligibility, device management for the gateway and a different care flow. See <a href="tel-how-telecom-works.html">How a mobile operator works</a>.', lvl: 'core' },
    { q: 'Which KPIs describe network health, and how would you use them in a customer-facing system?', a: 'Accessibility (registration and session set-up success), retainability (drop rate), integrity (throughput, latency, packet loss), mobility (handover success), and availability per site. Each is computed per cell, per region and per device model. For customer systems, correlate: alarms and KPI degradations become an incident with an affected area; match customers by address and serving cell; show care a known-issue banner; suppress duplicate tickets; and feed outage minutes to credits policy.', lvl: 'deep' },
    { q: 'What are cloud-native network functions and Open RAN?', a: 'Network functions moved from dedicated hardware to virtual machines (NFV) and then to containers orchestrated with Kubernetes, so the core is deployed, scaled and upgraded like other software, with the same CI/CD and observability concerns. <b>Open RAN</b> applies the idea to the radio: the base station is split into radio unit, distributed unit and centralised unit with open interfaces between them, so parts can come from different vendors and the baseband can run on general-purpose servers.', lvl: 'deep' }
  ],
  code: [
    { title: 'Plan to policy mapping (Java)', lang: 'java', code: `import java.util.List;

/** What the catalog says about a plan, expressed as characteristics rather than product names. */
record DataPolicy(String profileId, int premiumGb, int hotspotGb, int hotspotThrottleKbps, int qosPriority) {}

record UsageCounters(long cycleStartEpochDay, long totalMb, long hotspotMb) {}

sealed interface Rule {
    record Priority(int fiveQi, int priorityLevel) implements Rule {}
    record RateLimit(String trafficClass, int kbps) implements Rule {}
    record Monitor(String key, long thresholdMb) implements Rule {}
}

final class PolicyDecision {
    /** Pure function: same inputs, same rules. Counters from an older cycle count as zero. */
    static List<Rule> decide(DataPolicy p, UsageCounters c, long currentCycleStart) {
        long total = c.cycleStartEpochDay() == currentCycleStart ? c.totalMb() : 0;
        long hotspot = c.cycleStartEpochDay() == currentCycleStart ? c.hotspotMb() : 0;
        long premiumMb = p.premiumGb() * 1024L, hotspotMb = p.hotspotGb() * 1024L;

        var rules = new java.util.ArrayList<Rule>();
        boolean overPremium = total > premiumMb;
        rules.add(new Rule.Priority(9, overPremium ? p.qosPriority() + 1 : p.qosPriority()));   // deprioritise, not throttle
        if (hotspot >= hotspotMb) rules.add(new Rule.RateLimit("TETHERING", p.hotspotThrottleKbps()));
        if (!overPremium) rules.add(new Rule.Monitor("TOTAL", premiumMb));
        if (hotspot < hotspotMb) rules.add(new Rule.Monitor("TETHERING", hotspotMb));
        return List.copyOf(rules);
    }
}`, note: 'Comparing the counter’s cycle with the current cycle removes the dependency on a timely reset event. Rules carry characteristics from the catalog; no plan name appears in code.' },
    { title: 'Network KPIs and outage correlation (Postgres)', lang: 'sql', code: `CREATE TABLE cell_kpi_hour (
  cell_id            text        NOT NULL,
  hour               timestamptz NOT NULL,
  reg_attempts       bigint NOT NULL, reg_success   bigint NOT NULL,
  sess_attempts      bigint NOT NULL, sess_success  bigint NOT NULL,
  sessions           bigint NOT NULL, sess_dropped  bigint NOT NULL,
  PRIMARY KEY (cell_id, hour)
);

-- Cells whose session set-up success fell below 98% in the last hour, with enough traffic to matter.
SELECT cell_id,
       round(100.0 * sess_success / NULLIF(sess_attempts, 0), 2) AS setup_success_pct,
       round(100.0 * sess_dropped / NULLIF(sessions, 0), 2)      AS drop_pct
FROM   cell_kpi_hour
WHERE  hour = date_trunc('hour', now()) - interval '1 hour'
  AND  sess_attempts >= 500
  AND  sess_success < 0.98 * sess_attempts
ORDER  BY setup_success_pct;

-- Who is affected by an open network incident: customers whose line last used an affected cell.
CREATE TABLE incident_cell (incident_id bigint, cell_id text, PRIMARY KEY (incident_id, cell_id));
CREATE TABLE line_last_cell (subscriber_id bigint PRIMARY KEY, cell_id text NOT NULL, seen_at timestamptz NOT NULL);

SELECT i.incident_id, count(*) AS affected_lines
FROM   incident_cell i
JOIN   line_last_cell l USING (cell_id)
WHERE  l.seen_at > now() - interval '24 hours'
GROUP  BY i.incident_id;`, note: 'Rates need a minimum volume, otherwise one failed attempt out of two pages the on-call engineer. Location-derived data such as last serving cell is sensitive customer data and must be access-controlled.' }
  ]
});
