IA.register({
  track: 'domain',
  slug: 'tel-broadband-field-service',
  title: 'Home broadband & field service',
  tagline: 'A phone plan can be sold to anyone, anywhere. Home internet is sold to an <b>address</b>. Everything starts with one question, “can we serve this home, with what, and when?”, and most failures, from a wasted technician visit to a slow evening for the whole street, trace back to a wrong answer to it.',
  tldr: {
    problem: 'Teams that come from mobile treat home internet as one more plan. Then orders are accepted for homes the fibre does not reach, technicians arrive at the wrong flat, and a busy radio sector is sold until everybody on it is slow. The customer record was right; the <b>place</b> was wrong.',
    model: 'Four layers. <b>Place</b>: a normalised address tied to a location id and coordinates. <b>Serviceability</b>: which network can serve that place, at what speed, with how much spare capacity. <b>Fulfilment</b>: an order that may need a slot, a technician, a device and a port. <b>Assurance</b>: the gateway in the home reports its own health, so most faults can be found without a visit. Fixed wireless is limited by <b>shared radio capacity</b>. Fibre is limited by <b>how many homes were built past</b> and how many of them buy.',
    hook: 'Ask of any broadband system: what is the key for the <b>location</b>, who owns the answer to “<b>available?</b>”, how old is that answer at the moment of order, and what happens when the technician finds it was wrong?',
    facts: [
      { v: '2.5 / 1.25 Gbit/s', l: 'nominal GPON line rate, down and up, shared by all homes on one port. XGS-PON is about 10 Gbit/s in both directions (ITU-T G.984 and G.9807.1)' },
      { v: 'busy hour', l: 'what a shared network is sized for. 500 GB a month per home, with 8% of a day’s traffic in the busiest hour, is an average of about 3 Mbit/s per home in that hour' },
      { v: '10 business days', l: 'US broadband map test of “available”: the provider already has a connection there, or could start service with a routine installation in that time' }
    ]
  },
  intro: {
    what: 'Home broadband connects a building rather than a person. The main types are <b>fibre</b> to the home, <b>cable</b> (coax shared by a neighbourhood), <b>DSL</b> (old telephone copper, speed falls with distance), <b>fixed wireless access</b> (FWA, the mobile network feeding a stationary gateway) and <b>satellite</b>. They differ in who owns the last metres, what is shared, and whether someone has to visit. <b>Field service</b> is the business of sending the right technician, with the right parts, at the promised time, as rarely as possible.',
    analogy: { icon: '🚰', title: 'Water mains and tanker lorries', text: 'Fibre is a water main in the street: laying it past every house is very expensive, connecting one more house is cheap, and the flow is plentiful. Fixed wireless is a tanker on the corner with several hoses: no digging, service the same day, but everyone draws from one tank, and if too many hoses are open in the evening the pressure drops for all of them. So the main’s owner worries about how many houses sign up, and the tanker’s owner about how many hoses to allow.' },
    steps: [
      { t: 'Find the place', d: 'The customer types an address. The system <b>normalises</b> it (“12 Main Street, Apartment 4B” becomes 12 MAIN ST APT 4B), <b>validates</b> it against a reference list and <b>geocodes</b> it to coordinates. The result is a <b>location id</b>. A block of flats is one building with many locations.' },
      { t: 'Check serviceability', d: 'For that location: is there a fibre terminal within reach, a cable plant, a mobile sector with enough signal <b>and</b> spare capacity? The answer lists products, speeds, whether a visit is needed and why something is refused. TM Forum’s APIs name these steps geographic address (TMF673) and service qualification (TMF645).' },
      { t: 'Reserve', d: 'Between “yes” and the installation, someone else may take the last port or the last capacity slot. A short reservation tied to the order prevents selling it twice. If nothing is free, the address joins a <b>waitlist</b> that is worked through when capacity is added.' },
      { t: 'Book the slot or ship the box', d: 'If a visit is needed, the customer picks an <b>appointment</b> from real technician capacity in that area (TMF646). If not, a gateway is posted for <b>self-install</b>: plug in, follow the app, done.' },
      { t: 'Dispatch', d: 'On the day, <b>workforce management</b> assigns jobs to technicians by skill, tools, parts, travel time and promised window. The technician’s app holds the work order (TMF697), the location, photos and tests to pass.' },
      { t: 'Install and activate', d: 'For fibre: run the <b>drop</b> from the street terminal, fit the <b>ONT</b>, check the light level, register the ONT’s serial on the port, activate the speed profile. For wireless: place the gateway where the signal is best and tie the SIM, device and address together.' },
      { t: 'Verify before leaving', d: 'A speed test and a check from the network side, not only a green light. The order completes, billing starts on the activation date, inventory records port, ONT and location. See <a href="tel-bss-oss.html">BSS &amp; OSS</a> for the hand-offs.' },
      { t: 'Watch and care', d: 'The gateway reports signal, restarts, Wi-Fi quality and connected devices. Care runs <b>remote diagnosis</b> before booking a visit. Moving home is a new serviceability check, not an address edit.' }
    ],
    widget: 'tel-broadband-field-service-intro',
    terms: [
      ['FWA', 'Fixed wireless access: home internet over the mobile network to a stationary receiver.'],
      ['PON', 'Passive optical network: one fibre from the exchange is split, without powered equipment in the street, among many homes. GPON and XGS-PON are generations of it.'],
      ['OLT / splitter / ONT', 'Optical line terminal in the operator’s building; the passive device that divides the light, commonly 1:32 or 1:64 in total; the optical network terminal in the home.'],
      ['drop', 'The last piece of fibre or cable from the street terminal to the house. Usually built only when a customer orders.'],
      ['homes passed', 'Homes that could be connected with a normal installation because the network runs past them.'],
      ['penetration (take rate)', 'Homes connected ÷ homes passed. It decides whether a fibre build pays back.'],
      ['serviceability', 'The answer to “can we deliver product X at this location, and how?”.'],
      ['geocoding', 'Turning an address into coordinates. Has a precision: rooftop, parcel, street segment, postcode centre.'],
      ['truck roll', 'Sending a technician. The most expensive single step in the life of a broadband customer after the build itself.'],
      ['first-time-right', 'Share of jobs finished on the first visit with no repeat within a set number of days.'],
      ['CPE', 'Customer premises equipment: gateway, router, ONT, outdoor receiver.'],
      ['wholesale / open access', 'One company builds and runs the fibre; several retail providers sell service over it.']
    ]
  },
  visual: {
    title: 'How many homes fit on one radio sector?',
    caption: 'One mobile sector has a fixed busy-hour capacity shared by phones and home internet. 240 homes in its area have applied. Move the sliders for phone traffic, evening use per home and the planning limit, then switch the <b>admission gate</b> off to see what selling to everybody does. Phones have priority, so the homes get what is left. All figures are illustrative; the arithmetic is the one a planner uses.'
  },
  gotchas: [
    { trap: 'Using the address text as the key', why: '“12 Main St Apt 4B”, “12 Main Street #4B” and “4B/12 Main St” are one home; “12 N Main St” is a different one. Text keys create duplicates, hide an existing service at the address, and make “the previous tenant still has the port” impossible to see.', fix: 'Normalise and validate, then store a stable location id with parsed parts and coordinates. Keep the raw text the customer typed for support. Allow a manual path for new buildings that are in no reference file yet.' },
    { trap: 'Trusting a geocode without its precision', why: 'A postcode centre can be a kilometre from the house. Fibre serviceability by distance to a terminal, or radio signal prediction, is then computed for the wrong place and still looks exact, with six decimals.', fix: 'Store precision and source with every coordinate. Refuse automatic “yes” below rooftop or parcel precision; ask the customer to put the pin on a map, or send it for a desk survey.' },
    { trap: 'Selling fixed wireless on signal strength alone', why: 'Good signal means one home can get a high speed at noon. It says nothing about what is left at 21:00 when phones and 90 other homes share the sector. See coverage versus capacity on <a href="tel-how-telecom-works.html">How a mobile operator works</a>.', fix: 'Admit by busy-hour headroom per sector: capacity × planning limit − phone traffic − homes already admitted, divided by busy-hour demand per home. Recompute as phone traffic grows, and stop new sales before moving anyone out.' },
    { trap: 'Averaging the month instead of the busy hour', why: '500 GB a month sounds like 1.5 Mbit/s spread over 30 days. People use it in the evening. If 8% of a day falls in one hour, demand then is about 3 Mbit/s, twice the average.', fix: 'Plan on busy-hour throughput per home, measured, by product and by region, including growth. Averages are for billing, peaks are for engineering.' },
    { trap: 'Quoting penetration without its base', why: '40% of <b>homes passed</b>, of homes <b>ready for sale</b> (built, tested, permissions done) and of <b>marketable</b> homes are three different numbers. Areas opened last month drag the average down and say nothing about demand.', fix: 'Fix the definitions, report by build cohort (months since opening), and compare cohorts at the same age. Penetration at 12, 24 and 36 months is the curve that investors use.' },
    { trap: 'Sending a technician to a problem that is not there', why: 'Many reported “internet down” cases are Wi-Fi placement, a loose cable, a power cut or an outage already known. Each visit costs a technician hour or two plus travel, and the customer a morning.', fix: 'Gate the visit: check for a known outage, read the ONT or gateway remotely, run a guided test, and only then book. Record what the technician found, and compare it with the reason for dispatch: that ratio is the health of your diagnosis.' },
    { trap: 'Treating a house move as an address change', why: 'Changing the address field leaves the port at the old home tied up, bills a service that no longer exists, and for wireless moves load to a sector nobody checked. Where the service includes phone calls, the emergency address is wrong as well.', fix: 'Model a <b>move order</b>: qualify the new location, book it, overlap if wanted, activate there, cease here, recover or re-home the device, carry the price terms over by rule. Detect silent moves of wireless gateways by the serving cell.' },
    { trap: 'Appointment windows built from hope', why: 'If the calendar offers slots that no technician with the right skill can fill, or ignores travel time and the length of a typical fibre drop, afternoons slip and the last two customers of the day are cancelled.', fix: 'Publish slots from actual shifts × skills × area × realistic durations by job type, keep some capacity for repairs, and send updates when the estimate moves. Measure “arrived within the window” from the technician’s GPS or check-in, not from the closing note.' }
  ],
  scenarios: [
    { title: 'Technician on site, no fibre in the street', symptom: 'One order in twenty in a new area fails on the day: the nearest terminal is across a railway line. Customers had been told “available”.', diagnose: 'Plot failed orders against terminals. The failures cluster where straight-line distance is short but the path is long or blocked.', cause: 'Serviceability used distance as the crow flies from a street-level geocode. The build plan was marked “complete” when construction ended, before test and permission steps.', fix: 'Serve from the engineered assignment (each location pre-linked to a terminal by the network design) rather than from a radius. Only the state “ready for sale” opens an area. When a technician reports “not serviceable”, that result updates the location at once and triggers a check of its neighbours. Offer an alternative such as fixed wireless on the same call.' },
    { title: 'Evening slowdown after a good sales month', symptom: 'Homes on three wireless sectors see 5 to 10 Mbit/s after 20:00. Phones on the same sectors are also slower. Cancellations rise.', cause: 'The sales system read the capacity table once a night. A promotion produced 70 orders in a day on sectors with room for 20, and all were accepted.', fix: 'Reserve at order time with an atomic decrement on the sector’s remaining places, and expire unused reservations. Freeze sales on the three sectors, add carriers or a split sector if planned, offer affected homes a credit or a move to fibre where it exists. Alert on admitted versus limit, not only on speed complaints.' },
    { title: 'The previous tenant’s port', symptom: 'A new customer’s fibre activation fails with “port in use”. The old customer left two months ago and stopped paying; the account is closed.', cause: 'The cease order closed billing but the network step failed and was marked “ignore”. Inventory still shows the ONT on the port.', fix: 'Reconcile weekly: active ports without an active service, and active services without a port. Let a verified new occupant trigger a takeover that ceases the old service by rule. Re-use the ONT if it is still on the wall: that turns a visit into a remote activation.' },
    { title: 'Repeat visits hide in the averages', symptom: 'The field team reports 92% of jobs “completed”. Contacts about installation problems rise.', cause: 'A job closed as complete and a second job opened three days later under a different type. Nobody linked them. Real first-time-right was 81%.', fix: 'Define first-time-right on the <b>location</b>: no further visit or fault within 30 days of the install. Require proof at closing: light level inside limits, speed test, photo of the terminal. Give the feedback to the technician and to whoever sold or designed the job, because many repeats begin before the van leaves.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A sector carries 1,200 Mbit/s in the busy hour and is planned to 80%. Phones use 660. A home needs 3 Mbit/s on average in that hour. 88 homes are already admitted and 20 apply. Print the total number of homes the sector can hold, how many applications are accepted and how many are waitlisted.', code: `public class Main {
    public static void main(String[] a) {
        int capacity = 1200, planPct = 80, phones = 660, perHome = 3;
        int admitted = 88, applications = 20;
        int headroom = capacity * planPct / 100 - phones;        // Mbit/s left for homes
        int maxHomes = headroom / perHome;
        int accept = Math.max(0, Math.min(applications, maxHomes - admitted));
        System.out.println(maxHomes + " " + accept + " " + (applications - accept));
    }
}`, options: ['180 20 0', '100 12 8', '100 20 0', '320 20 0'], answer: 1, run: true, expect: '100 12 8', explain: '1,200 × 80% = 960; minus 660 leaves 300; at 3 each that is 100 homes. Only 12 places remain. If phone traffic later grows by 10% (66 Mbit/s), the limit falls to 78 homes and the sector is over plan without selling anything. Growth has to be in the plan from the start.' },
    { kind: 'predict', q: 'A fibre build passes 10,000 homes at 1,100 each. 3,500 homes connect, and each connection costs a further 700. A connected home contributes 60 a month after running costs. Print penetration in percent, the total investment per connected home, and the months to recover it.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal passed = new BigDecimal("10000"), connected = new BigDecimal("3500");
        BigDecimal perPassed = new BigDecimal("1100"), perConnect = new BigDecimal("700");
        BigDecimal monthly = new BigDecimal("60");

        BigDecimal penetration = connected.multiply(new BigDecimal("100")).divide(passed, 1, RoundingMode.HALF_UP);
        BigDecimal total = passed.multiply(perPassed).add(connected.multiply(perConnect));
        BigDecimal perCustomer = total.divide(connected, 2, RoundingMode.HALF_UP);
        BigDecimal months = perCustomer.divide(monthly, 0, RoundingMode.CEILING);
        System.out.println(penetration + " " + perCustomer + " " + months);
    }
}`, options: ['35.0 1800.00 30', '35.0 3842.86 65', '35.0 3142.86 53', '28.6 3842.86 65'], answer: 1, run: true, expect: '35.0 3842.86 65', explain: 'The homes that do not buy must be paid for by those that do: 1,100 ÷ 0.35 = 3,142.86, plus 700 to connect. At 25% penetration it is 5,100 and 85 months. That is why fibre builders pre-sell a street, choose areas with weak competition, and open their network to other retailers.' },
    { kind: 'predict', q: 'A simple normaliser turns four typed addresses into keys. How many different homes does it find?', code: `import java.util.*;

public class Main {
    static final Map<String, String> SHORT = Map.of("STREET", "ST", "NORTH", "N", "APARTMENT", "APT", "UNIT", "APT");

    static String key(String raw) {
        String s = raw.toUpperCase(Locale.ROOT).replace("#", " APT ").replace(".", " ").replace(",", " ");
        List<String> out = new ArrayList<>();
        for (String w : s.trim().split(" +")) out.add(SHORT.getOrDefault(w, w));
        return String.join(" ", out);
    }
    public static void main(String[] a) {
        Set<String> homes = new TreeSet<>();
        for (String s : List.of("12 Main St. Apt 4B", "12 MAIN STREET #4B", "12 Main St", "12 North Main Street, Unit 4B"))
            homes.add(key(s));
        System.out.println(homes.size() + " " + homes.iterator().next());
    }
}`, options: ['4 12 MAIN ST', '3 12 MAIN ST', '2 12 MAIN ST APT 4B', '1 12 MAIN ST APT 4B'], answer: 1, run: true, expect: '3 12 MAIN ST', explain: 'The first two are the same flat. “12 Main St” without a flat number may be the whole building: it must be asked, not guessed. “12 North Main” is a different street. Real normalisers use postal reference data; rules like these only get you the easy part, and they break on names such as “St James Street”.' },
    { kind: 'concept', q: 'One GPON port runs at about 2,488 Mbit/s downstream and is split 1:32. What does each home get?', options: ['Exactly 78 Mbit/s, always', 'A share: about 78 Mbit/s if all 32 pull data at once, and far more in practice because they rarely do', '2,488 Mbit/s guaranteed', '32 Mbit/s'], answer: 1, explain: '2,488 ÷ 32 = 77.8. The OLT schedules capacity among active homes, so a 1 Gbit/s product works on a shared 2.5 Gbit/s port as long as few homes peak together. Operators watch port use and move heavy ports to XGS-PON, which can run on the same fibre at other wavelengths.' },
    { kind: 'concept', q: 'A fibre home reports no service. The OLT shows that the ONT sent a “dying gasp” message at 14:03 and has been silent since. Best next step?', options: ['Send a splicing crew', 'Tell the customer that the ONT lost electrical power at 14:03, and check the socket or a local power cut before any visit', 'Replace the OLT card', 'Reset the customer’s password'], answer: 1, explain: 'A dying gasp is the last signal an ONT sends on losing power. A cut fibre looks different: loss of signal with no gasp, and often several homes on the same splitter together. Reading such signals correctly is what removes unnecessary visits.' },
    { kind: 'concept', q: 'A wireless home internet gateway suddenly appears on a cell 40 km from its registered address. What should happen?', options: ['Nothing, it is a mobile network', 'Flag a possible move: check capacity at the new sector, contact the customer, and apply the product’s location terms', 'Block the SIM as stolen immediately', 'Change the account address automatically'], answer: 1, explain: 'The product was sold for one place where capacity was checked. It might be a legitimate house move, a holiday, or a resale. Policy decides; the system’s job is to detect it and offer a proper move order. Automatic address edits would corrupt tax, map and emergency data.' },
    { kind: 'concept', q: 'Which of these does the US broadband label rule, as changed in 2026, let a provider do?', options: ['Drop the label entirely', 'Show pass-through fees as one total rather than a list, and link to the full label at the point of sale', 'Show only the promotional price', 'Publish it for business customers only'], answer: 1, explain: 'The FCC order of July 2026 kept the label and relaxed how it is shown. Rules like this change within a year or two of being written, so label content should be generated from the product catalog with effective dates, not designed into a page.' }
  ],
  interview: [
    { q: 'Compare the main types of home internet.', a: '<ul><li><b>Fibre (GPON, XGS-PON)</b>: highest and most even speed, low delay; very expensive to build past homes; usually one install visit.</li><li><b>Cable</b>: fibre to the neighbourhood, then shared coax (the DOCSIS standards); fast downstream, traditionally much slower upstream; reuses TV plant.</li><li><b>DSL</b>: telephone copper; speed falls quickly with distance from the cabinet; being retired in many markets.</li><li><b>Fixed wireless</b>: no digging, live in a day, self-install; shared radio capacity limits how many homes can be sold and speed varies.</li><li><b>Satellite</b>: reaches anywhere. Geostationary satellites sit about 36,000 km up, so a round trip takes half a second or more. Low-orbit constellations cut that to tens of milliseconds but share capacity per area.</li></ul>For systems the split that matters is: visit or no visit, and what the scarce resource is (a port, a sector, a beam).', lvl: 'core' },
    { q: 'How would you design an address and serviceability service?', a: 'Three parts. (1) <b>Address</b>: parse, normalise, validate against postal and property data, geocode, return a location id with a confidence and precision; support units within buildings. (2) <b>Assignment</b>: for each location, the network resources that can serve it (terminal, node, sector) from the design data. (3) <b>Qualification</b>: combine assignment, current capacity, product rules and work in progress into a list of offers with reasons for refusals. Precompute for all locations and refresh by events; at order time re-check and <b>reserve</b>. Store every answer given with its inputs, because the question “why were we told yes?” comes up in complaints and in mapping challenges.', fu: 'Latency versus truth? Browse from the cached answer; confirm on the live one at checkout. Show “checking” rather than a false promise.', lvl: 'deep' },
    { q: 'Explain fixed wireless capacity planning with numbers.', a: 'Take a sector that can carry 1,200 Mbit/s in its busy hour with normal radio conditions. Plan to 80%: 960. Phones take 660. That leaves 300. A home that uses 500 GB a month, with 8% of daily traffic in the busiest hour, averages 500 × 8,000 ÷ 30 × 0.08 ÷ 3,600 ≈ 3.0 Mbit/s then. So 100 homes. If phone traffic grows 10% a year, next year’s limit is 78. Levers: more spectrum, splitting the sector, outdoor antennas (better signal uses less capacity per bit), a lower priority for home traffic, and moving homes to fibre when it arrives.', lvl: 'deep' },
    { q: 'How do you run a waitlist fairly and safely?', a: 'Key it by location and product, with time of joining. When capacity appears (a customer leaves, a carrier is added, fibre reaches the street) a job allocates places in order, creates a <b>time-limited reservation</b>, and sends an invitation. Unused reservations return to the pool. Re-check credit and consent at that point, since months may have passed. Report demand on the waitlist by sector to network planning: it is the best signal of where capacity would earn money.', lvl: 'core' },
    { q: 'Walk through a PON from exchange to home.', a: 'The <b>OLT</b> has ports; one feeder fibre per port goes to the area. Passive <b>splitters</b>, in one or two stages, divide it to 32 or 64 homes. A distribution fibre reaches a <b>terminal</b> near the houses; the <b>drop</b> goes to the wall; the <b>ONT</b> turns light into Ethernet. Downstream every ONT receives all the light and keeps only its own encrypted frames. Upstream the OLT grants time slots so that homes do not collide. Each ONT is recognised by serial number on a given port, and gets a service profile. For support the useful facts are: optical power at both ends, errors, last seen, reason for going away, and neighbours on the same splitter.', lvl: 'deep' },
    { q: 'What do homes passed, connected and penetration tell you?', a: 'Cost has two parts: per home <b>passed</b> (digging, poles, permits), spent before the first customer, and per home <b>connected</b> (drop, ONT, visit). Example: 1,100 and 700. At 35% penetration the investment per customer is 1,100 ÷ 0.35 + 700 = 3,843. At 25% it is 5,100. So penetration by age of the build is the key number, and the engineering priorities follow: accurate availability, quick installation, low cancellation between order and install, and wholesale partners to fill the network.', lvl: 'core' },
    { q: 'Describe the appointment and dispatch problem.', a: 'Booking promises capacity days ahead; dispatch solves the day. Booking works on <b>buckets</b>: hours available per area, skill and half day, minus expected repair work. Dispatch is a vehicle routing problem with time windows, skills, parts and changing facts; solvers use heuristics and re-plan as jobs overrun. Constraints that must be hard: licence or safety skills, promised window for customers who were already moved once, two-person jobs. Good practice: freeze the next job to avoid thrashing, show the customer a live estimate, and keep a human dispatcher who can override with a reason.', lvl: 'deep' },
    { q: 'What does a truck roll cost and how do you reduce visits?', a: 'Labour, travel, vehicle, parts and the lost slot. Use your own cost; suppose 150. If 85% of jobs are right first time and repeats succeed at the same rate, the expected number of visits is 1 ÷ 0.85 = 1.18, so the real cost of a job is about 176. Reduce visits with self-install kits and app guidance, remote diagnosis before booking, reusing drops and ONTs already on site, posting a replacement gateway, and fixing the data that sends technicians to the wrong place. Track avoided visits only where the problem stayed solved.', lvl: 'core' },
    { q: 'What telemetry comes from the home, and how is it managed?', a: 'Signal and serving cell for wireless, optical levels for fibre, uptime and restarts, firmware version, throughput tests, Wi-Fi channel, signal per device and number of connected devices. Gateways are managed remotely with Broadband Forum protocols: TR-069 (CWMP) and its successor TR-369 (USP), or a vendor’s cloud. Uses: detect faults before a call, group homes failing together, roll out firmware in rings with automatic stop. Limits: device names and usage patterns reveal who is at home, so collect what diagnosis needs, keep it briefly, and control access.', lvl: 'core' },
    { q: 'How could an AI agent help in broadband support?', a: 'As a diagnostician with read-only tools: known outages at the location, gateway or ONT state, recent changes, history of visits. It walks the customer through checks, explains the finding in plain words, and proposes one action. It may reboot the gateway or rebook a visit through gated tools, and it opens a work order with evidence attached, so the technician does not start from zero. For the back office, models read technicians’ free-text notes and photos to spot wrong terminal assignments. Measure visits avoided <b>and</b> repeat contact, and compare the agent’s diagnosis with what the technician found. Guardrails are on <a href="tel-care-assurance.html">Customer care &amp; service assurance</a>.', lvl: 'deep' },
    { q: 'What is wholesale or open access, and what changes in the systems?', a: 'The network owner sells to several retail providers. <b>Passive</b> access rents fibre or ducts; <b>active</b> (bitstream) access rents a ready connection at a speed. It improves penetration for the owner and saves the retailer a build. In some countries it is ordered by the regulator, elsewhere it is commercial or a joint venture. Systems need: a serviceability and ordering API for partners, appointments run by the owner but promised by the retailer, fault tickets that cross companies with clear responsibility, provider switching at the same address, wholesale billing, and strict separation, so that one retailer cannot see another’s customers. See <a href="tel-business-iot-wholesale.html">Business, IoT &amp; wholesale</a>.', lvl: 'deep' },
    { q: 'How do you handle a customer moving home?', a: 'One order with two halves joined by dates. Qualify the new address first, since the current product may not exist there. Offer the best equivalent. Book the new activation, set the old cease for the day after, reuse the device if it fits. Keep account, contract terms and tenure. If a visit fails at the new home, do <b>not</b> cease the old one automatically. For wireless, the sector place is released at the old location and taken at the new one in one transaction, or neither.', lvl: 'core' },
    { q: 'What should an engineer know about US broadband labels and the broadband map?', a: 'Two consumer-information duties. The <b>label</b> shows price, fees, speeds, delay, data allowance and links in a standard format at the point of sale. In July 2026 the FCC adopted a relaxed version (part of it still waits for its start date): pass-through fees may be shown as one total, the full label may sit behind a link or icon, staff need not read it aloud word for word, and the machine-readable file is no longer required, while accessibility is. The <b>map</b>: providers report twice a year where fixed service is available, by location, against a common list of locations (the “Fabric”), and anyone may challenge a claim. Practical effects: the same serviceability data feeds sales and the filing, so a false “available” becomes a public error; keep evidence per location; generate labels from the catalog.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'From search extracts read in December 2026; the full documents were not opened. Check the current text.<ul><li><a href="https://docs.fcc.gov/public/attachments/FCC-26-48A1.pdf" target="_blank" rel="noopener">FCC 26-48, broadband label order (July 2026)</a> and <a href="https://broadbandbreakfast.com/fccs-streamlined-broadband-label-rules-take-effect-september-14.md" target="_blank" rel="noopener">Broadband Breakfast</a>, which reports the rules took effect on 14 September 2026. The Federal Register notice of 13 August 2026 leaves out one part: the change to the label section itself (§ 8.1(a)) waits for a separate notice, so check whether that has appeared.</li><li><a href="https://help.bdc.fcc.gov/hc/en-us/articles/5290946484763-Fixed-Broadband-Availability-Data-Overview" target="_blank" rel="noopener">FCC Broadband Data Collection help</a>: the meaning of “available” and the 10 business days.</li><li><a href="https://docs.fcc.gov/public/attachments/DOC-421878A1.pdf" target="_blank" rel="noopener">FCC (May 2026)</a>: simpler process for challenging the location list.</li><li><a href="https://www.itu.int/en/ITU-T/studygroups/2017-2020/15/Documents/flyers/Flyer_ITU-T_PON_Overview.pdf" target="_blank" rel="noopener">ITU-T PON overview</a>: line rates of GPON and XGS-PON.</li><li><a href="https://tmforum.org/oda/open-apis/table" target="_blank" rel="noopener">TM Forum Open API table</a>: API numbers.</li></ul>Capacity, cost and penetration figures are worked examples, not industry averages.', lvl: 'core' }
  ],
  code: [
    { title: 'Reserve a sector place without overselling (Postgres)', lang: 'sql', code: `CREATE TABLE sector_capacity (
  sector_id       text PRIMARY KEY,
  busy_hour_mbps  numeric(8,1) NOT NULL,          -- what the sector can carry in its busy hour
  plan_limit      numeric(4,3) NOT NULL DEFAULT 0.80,
  phone_mbps      numeric(8,1) NOT NULL,          -- measured, refreshed daily, includes a growth margin
  per_home_mbps   numeric(5,2) NOT NULL DEFAULT 3.0,
  homes_held      int NOT NULL DEFAULT 0 CHECK (homes_held >= 0)
);
CREATE TABLE fwa_reservation (
  order_id    bigint PRIMARY KEY,                 -- one per order: retries are harmless
  location_id bigint NOT NULL,
  sector_id   text   NOT NULL REFERENCES sector_capacity,
  state       text   NOT NULL CHECK (state IN ('HELD','ACTIVE','RELEASED')),
  expires_at  timestamptz
);
CREATE UNIQUE INDEX one_live_per_location ON fwa_reservation (location_id) WHERE state <> 'RELEASED';

-- The row lock taken by UPDATE makes concurrent orders queue up; the WHERE clause is the gate.
WITH already AS (
  SELECT 1 FROM fwa_reservation WHERE order_id = :order),
taken AS (
  UPDATE sector_capacity
  SET    homes_held = homes_held + 1
  WHERE  sector_id = :sector
    AND  NOT EXISTS (SELECT 1 FROM already)
    AND  homes_held < floor((busy_hour_mbps * plan_limit - phone_mbps) / per_home_mbps)
  RETURNING sector_id)
INSERT INTO fwa_reservation (order_id, location_id, sector_id, state, expires_at)
SELECT :order, :location, sector_id, 'HELD', now() + interval '7 days' FROM taken;
-- 1 row inserted: place held.  0 rows: already held for this order, or full -> offer the waitlist.

-- Give back expired holds. Run every few minutes.
WITH gone AS (
  UPDATE fwa_reservation SET state = 'RELEASED'
  WHERE state = 'HELD' AND expires_at < now() RETURNING sector_id)
UPDATE sector_capacity s SET homes_held = s.homes_held - g.n
FROM (SELECT sector_id, count(*) AS n FROM gone GROUP BY sector_id) g
WHERE s.sector_id = g.sector_id;`, note: 'If two copies of the same order run at the same moment, the primary key rejects the second insert and its whole statement rolls back, including the count.' },
    { title: 'Matching jobs to technicians (Java)', lang: 'java', code: `import java.time.Duration;
import java.time.LocalTime;
import java.util.*;

record Tech(String id, Set<String> skills, String area, LocalTime freeAt, LocalTime shiftEnd) {}
record Job(String id, String area, Set<String> needs, Duration length, LocalTime from, LocalTime to, boolean movedBefore) {}
record Assignment(String jobId, String techId, LocalTime start) {}

/** Greedy first plan. A real solver improves it, but the hard rules stay the same. */
final class Dispatch {
    static final Duration SAME_AREA = Duration.ofMinutes(15), OTHER_AREA = Duration.ofMinutes(40);

    static List<Assignment> plan(List<Job> jobs, List<Tech> techs) {
        Map<String, Tech> state = new LinkedHashMap<>();
        techs.forEach(t -> state.put(t.id(), t));
        List<Assignment> out = new ArrayList<>();

        // Customers we already let down go first, then the earliest window to close.
        List<Job> order = new ArrayList<>(jobs);
        order.sort(Comparator.comparing(Job::movedBefore).reversed().thenComparing(Job::to));

        for (Job j : order) {
            state.values().stream()
                .filter(t -> t.skills().containsAll(j.needs()))
                .filter(t -> !start(t, j).isAfter(j.to()))                              // arrives inside the window
                .filter(t -> !start(t, j).plus(j.length()).isAfter(t.shiftEnd()))
                .min(Comparator.comparing((Tech t) -> start(t, j)).thenComparing(t -> t.skills().size()))
                .ifPresent(t -> {
                    LocalTime s = start(t, j);
                    out.add(new Assignment(j.id(), t.id(), s));
                    state.put(t.id(), new Tech(t.id(), t.skills(), j.area(), s.plus(j.length()), t.shiftEnd()));
                });
        }
        return out;                                                                     // jobs not listed need a call today
    }

    private static LocalTime start(Tech t, Job j) {
        LocalTime arrive = t.freeAt().plus(t.area().equals(j.area()) ? SAME_AREA : OTHER_AREA);
        return arrive.isBefore(j.from()) ? j.from() : arrive;
    }
}`, note: 'The tie-break prefers the technician with fewer skills, so that the fibre splicer is not spent on a cable swap. Unassigned jobs are returned to a person, never dropped silently.' },
    { title: 'Reconcile ports with services (Postgres)', lang: 'sql', code: `CREATE TABLE ont_seen (                         -- what the OLTs report every night
  olt_port text NOT NULL, ont_serial text NOT NULL, last_seen timestamptz, rx_dbm numeric(5,2),
  PRIMARY KEY (olt_port, ont_serial));
CREATE TABLE fibre_service (                    -- what inventory believes
  service_id bigint PRIMARY KEY, location_id bigint NOT NULL, olt_port text NOT NULL,
  ont_serial text NOT NULL, state text NOT NULL CHECK (state IN ('ACTIVE','CEASED')));

SELECT coalesce(f.olt_port, o.olt_port) AS olt_port, coalesce(f.ont_serial, o.ont_serial) AS ont_serial,
       CASE
         WHEN f.service_id IS NULL                       THEN 'ONT without a service: free the port or find the customer'
         WHEN f.state = 'CEASED' AND o.last_seen > now() - interval '7 days'
                                                         THEN 'ceased but still online: network step failed'
         WHEN f.state = 'ACTIVE' AND o.ont_serial IS NULL THEN 'billed but not on the network'
         WHEN f.state = 'ACTIVE' AND o.rx_dbm < -27      THEN 'weak light: check before the customer calls'
       END AS finding
FROM fibre_service f
FULL JOIN ont_seen o ON o.olt_port = f.olt_port AND o.ont_serial = f.ont_serial
WHERE f.service_id IS NULL
   OR (f.state = 'CEASED' AND o.last_seen > now() - interval '7 days')
   OR (f.state = 'ACTIVE' AND (o.ont_serial IS NULL OR o.rx_dbm < -27));`, note: 'The light threshold depends on the optics class in use; −27 dBm is a common receiver limit for GPON home terminals. Take yours from the equipment data sheet.' }
  ]
});
