IA.register({
  track: 'domain',
  slug: 'tel-subscriber-lifecycle',
  title: 'Subscriber lifecycle & identifiers',
  tagline: 'A mobile line is four separate things that are only <b>temporarily tied together</b>: a phone number (<b>MSISDN</b>), a subscription on a SIM (<b>IMSI</b> on an <b>ICCID</b>), a device (<b>IMEI</b>) and a billing account. Every one of them can change while the “line” lives on. Model the ties with dates, never as columns on one row.',
  tldr: {
    problem: 'Systems that key a customer on the phone number break the first time a number is ported out, recycled to a stranger, or swapped to a new SIM. Fraud, wrong-person disclosures and unbillable usage all trace back to confusing which identifier names which thing.',
    model: 'An <b>account</b> is who pays. A <b>subscriber</b> (line) is one service on that account. A subscriber <em>currently has</em> a number, a SIM profile and a device. The network authenticates the <b>IMSI</b>, routes calls to the <b>MSISDN</b>, and sees the <b>IMEI</b> of whatever device the SIM is in. Lifecycle changes (activate, suspend, restore, SIM swap, port, cancel) are transitions on the subscriber, each with a reason, an actor and an effective time.',
    hook: 'Ask of any identifier: does it name the <b>person</b>, the <b>contract</b>, the <b>number</b>, the <b>SIM</b> or the <b>hardware</b>? Then ask how long that binding is guaranteed to last. For a phone number the honest answer is “until the next port or recycle”.',
    facts: [
      { v: '15 digits', l: 'maximum length of an E.164 phone number (MSISDN) and of an IMSI; an IMEI is exactly 15 digits: 8-digit TAC, 6-digit serial, 1 Luhn check digit' },
      { v: '19–20 digits', l: 'length of an ICCID, the SIM or eSIM profile serial number; it starts with 89 (telecom) and ends with a Luhn check digit' },
      { v: 'MCC + MNC + MSIN', l: 'structure of an IMSI: 3-digit mobile country code, 2- or 3-digit mobile network code (3 in the US), then the subscriber number' }
    ]
  },
  intro: {
    what: 'The subscriber lifecycle is everything that happens to a line from the first sale to the day its number is given to someone else. It is the heart of an operator’s customer data model, because sales, provisioning, charging, billing, care and fraud all refer to the same line and all need to agree on its state and its identifiers at any point in time.',
    analogy: { icon: '🏠', title: 'House, address, key and tenant', text: 'A tenant (subscriber) rents a house. The address (phone number) is how others find it, and the next tenant inherits the address. The key (SIM) opens the door and can be re-cut if lost: that is a SIM swap. The furniture (device) moves in and out freely. The lease is signed by whoever pays (account holder), who may not live there. Hand a new key to the wrong person and they receive the tenant’s post: that is SIM swap fraud.' },
    steps: [
      { t: 'Account and credit', d: 'A billing account is created for the <b>financially responsible party</b>. A credit check sets how many lines and how much device financing are allowed. Other people on a family plan are <b>authorised users</b> with limited rights. See <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.' },
      { t: 'Number', d: 'A new number is assigned from the operator’s pool for the customer’s area, or an existing number is <b>ported in</b> from another operator.' },
      { t: 'SIM', d: 'A physical SIM card is handed over, or an <b>eSIM</b> profile is prepared on a server (SM-DP+) and downloaded to the device by QR code, activation code or push. Either way the profile carries an IMSI and a secret key.' },
      { t: 'Provisioning', d: 'The subscriber record is created in the network’s subscriber database (HLR in 2G/3G, <b>HSS</b> in 4G, <b>UDM/UDR</b> in 5G): IMSI, key reference, MSISDN, allowed services, policy profile.' },
      { t: 'First attach', d: 'The phone presents its identity, the network authenticates the SIM, and the line is live. The network now also knows the IMEI. Billing starts from the activation date.' },
      { t: 'Changes, then the end', d: 'Plan changes, SIM swaps, device upgrades, suspensions and restores follow for years. On cancellation or port-out the subscriber is deactivated; a number that was not ported is <b>aged</b> and later reassigned.' }
    ],
    widget: 'tel-subscriber-lifecycle-intro',
    terms: [
      ['MSISDN', 'The phone number in international E.164 form: country code + national number, at most 15 digits, written with a leading +.'],
      ['IMSI', 'International mobile subscriber identity. Identifies the subscription stored on the SIM. The network authenticates this, not the phone number.'],
      ['ICCID', 'Integrated circuit card identifier: the serial number of a SIM card or eSIM profile. Printed on the card; used by inventory and logistics.'],
      ['IMEI', 'International mobile equipment identity: the device’s serial. The first 8 digits (TAC) identify make and model.'],
      ['EID', 'The 32-digit identifier of an eSIM chip (eUICC) in a device. One EID can hold several profiles, each with its own ICCID and IMSI.'],
      ['BAN', 'Billing account number: the operator’s own key for the account that receives the bill.'],
      ['port-in / port-out', 'Moving a phone number to or from another operator while keeping the number.'],
      ['SUPI / SUCI', '5G names: the permanent subscriber identifier (usually the IMSI) and its encrypted, concealed form sent over the air.']
    ]
  },
  visual: {
    title: 'Line state machine and identifier decoder',
    caption: 'Top: a line with its current number, SIM and device. Apply actions and watch which identifier changes and which stays; invalid actions are disabled for the current state. Bottom: pick or type an identifier to split it into its parts and verify the Luhn check digit. The key lesson: the subscriber id never changes, everything else can.'
  },
  gotchas: [
    { trap: 'Using the phone number as a primary or foreign key', why: 'Numbers are ported out to other operators, changed on request, and after cancellation recycled to a different person. History keyed by number attaches an old customer’s records to a new one.', fix: 'Key on a surrogate subscriber id that never changes and never gets reused. Hold the number in an effective-dated assignment table and always query it with a point in time.' },
    { trap: 'Assuming MNC is always two digits', why: 'The mobile network code is 2 digits in most of the world and 3 in North America. The length cannot be derived from the IMSI digits alone. Splitting <code>310150…</code> as MCC 310, MNC 15 silently produces a wrong network.', fix: 'Look up MNC length from a table keyed by MCC (and maintained from numbering plans). Store MCC and MNC as separate text columns; leading zeros matter.' },
    { trap: 'Treating identifiers as numbers', why: 'An ICCID has 19 or 20 digits: beyond a 64-bit integer’s 19 safe digits. IMSIs and MSINs can have leading zeros. A spreadsheet or a <code>long</code> turns them into something else.', fix: 'Store all of them as text with a format check. Validate length, digits only, and the Luhn digit where one exists (IMEI, ICCID). MSISDN and IMSI have no check digit.' },
    { trap: 'Confusing a SIM swap with a device change', why: 'A device change keeps the SIM and only changes the IMEI the network observes: low risk. A SIM swap moves the number to a new SIM, so whoever holds the new SIM receives the calls and text codes: the classic account-takeover step.', fix: 'Treat SIM swap, eSIM re-download and port-out as high-risk events: strong authentication first, notify the customer on another channel, and expose the “last SIM change” time to fraud checks.' },
    { trap: 'Believing the IMEI on the order is the IMEI in use', why: 'The device sold with the line is only the first device. Customers move SIMs between phones freely. The network sees the real IMEI at attach time.', fix: 'Keep two facts apart: the device <em>financed on</em> the line (a commercial relationship) and the device <em>last seen</em> on the line (a network observation with a timestamp).' },
    { trap: 'Deactivating and reactivating instead of suspending', why: 'A deactivation releases the number to ageing, ends promotions and instalment terms and closes the subscriber record. Doing it for a customer who only lost a phone or missed a payment destroys state that cannot be restored cleanly.', fix: 'Use suspension with a reason code (lost or stolen, non-payment, seasonal, fraud hold). Suspension keeps number, SIM and commercial terms; restore reverses it.' },
    { trap: 'Reassigning numbers too soon', why: 'The next holder of a recycled number receives the previous holder’s calls, text codes and debt collectors. Apps that use the number as login can hand over an account.', fix: 'Age numbers before reuse. In the US, FCC rules set a minimum ageing period of 45 days before reassignment, and a Reassigned Numbers Database lets callers check for a change of holder; check current details.' }
  ],
  scenarios: [
    { title: 'A port-in is rejected three times', symptom: 'A customer in a store wants to bring their number. The port request comes back rejected each time; the new line cannot be activated with that number.', cause: 'The request must match what the losing operator holds: account number, the port-out PIN (a transfer code the customer must obtain from the old operator), billing ZIP code and the name of the account holder. The customer gave the device passcode instead of the port-out PIN, and is an authorised user rather than the account holder.', fix: 'Validate at capture: explain which PIN is needed and how to obtain it, confirm the account holder is present. Meanwhile activate on a temporary number so service starts, and let the port complete as a follow-up step of the same order. Surface the losing operator’s rejection reason code to the rep in plain words.' },
    { title: 'A new customer receives someone else’s bank codes', symptom: 'A customer with a brand-new number complains about one-time passcodes and calls meant for another person.', cause: 'The number was cancelled by its previous holder, aged, and reassigned. The previous holder never removed it from their bank and app accounts.', fix: 'Respect the ageing period and, where possible, prefer numbers that have been idle longest. Offer a free number change. On the business side, companies that send codes should check a reassigned-number source before trusting an old number.' },
    { title: 'Usage that cannot be billed after SIM swaps', symptom: 'Mediation rejects a steady trickle of usage records: “IMSI not found for subscriber”. All are from lines that swapped SIM recently.', cause: 'The subscriber-to-SIM table kept only the current IMSI. Records from before the swap arrived late (roaming records can lag by days) and no longer matched.', fix: 'Make the subscriber–SIM binding effective-dated and resolve usage by IMSI <b>as of the event time</b>, not as of now. Reprocess the rejects. See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.' },
    { title: 'Suspended for non-payment, restored twice', symptom: 'After paying, a customer’s line flaps: restored, suspended again an hour later, restored again.', cause: 'Two processes owned the same state. Collections sent a suspend from a batch built before the payment posted; the payment event triggered a restore. Order of arrival decided the outcome.', fix: 'One owner for the line state machine. Each command carries the reason and the version it was based on; the suspend is rejected because the collections state changed. Model suspension reasons as a set: a line is active only when no reason remains.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'An IMEI’s last digit is a Luhn check digit: from the right, double every second digit, subtract 9 from results above 9, and the total must be divisible by 10. Which of these three pass?', code: `public class Main {
    static boolean luhn(String s) {
        int sum = 0;
        boolean dbl = false;                       // rightmost digit is not doubled
        for (int i = s.length() - 1; i >= 0; i--) {
            int d = s.charAt(i) - '0';
            if (dbl) { d *= 2; if (d > 9) d -= 9; }
            sum += d;
            dbl = !dbl;
        }
        return sum % 10 == 0;
    }
    public static void main(String[] a) {
        System.out.println(luhn("490154203237518") + " "      // sample IMEI
                         + luhn("490154203237581") + " "      // last two digits swapped
                         + luhn("89019990000000001236"));     // 20-digit ICCID
    }
}`, options: ['true true true', 'true false true', 'true false false', 'false false true'], answer: 1, run: true, expect: 'true false true', explain: 'The first is a valid IMEI. Swapping the last two digits breaks the check. The same algorithm validates an ICCID. A valid check digit only says the number is well formed, not that the device exists or is not blocklisted.' },
    { kind: 'predict', q: 'Split three IMSIs into MCC, MNC and MSIN. The MNC length depends on the country: 3 digits for US codes, 2 for Germany (262) and India (404).', code: `import java.util.*;

public class Main {
    static final Map<String, Integer> MNC_LEN = Map.of("310", 3, "311", 3, "262", 2, "404", 2);

    static String split(String imsi) {
        String mcc = imsi.substring(0, 3);
        int n = MNC_LEN.getOrDefault(mcc, 2);
        return mcc + "-" + imsi.substring(3, 3 + n) + "-" + imsi.substring(3 + n);
    }
    public static void main(String[] a) {
        System.out.println(split("310999012345678"));
        System.out.println(split("262019876543210"));
        System.out.println(split("404450000012345"));
    }
}`, options: ['310-99-9012345678\n262-01-9876543210\n404-45-0000012345', '310-999-012345678\n262-01-9876543210\n404-45-0000012345', '310-999-012345678\n262-019-876543210\n404-450-000012345', '310-999-12345678\n262-01-9876543210\n404-45-12345'], answer: 1, run: true, expect: '310-999-012345678\n262-01-9876543210\n404-45-0000012345', explain: 'A US IMSI has a 3-digit MNC and a 9-digit MSIN; the others have a 2-digit MNC and a 10-digit MSIN. Leading zeros in the MSIN survive only because everything is a string.' },
    { kind: 'predict', q: 'Normalise five ways of writing a phone number to E.164, assuming a US caller (country code 1, international prefix 011). What is printed?', code: `public class Main {
    static String e164(String raw) {
        String d = raw.replaceAll("[^0-9+]", "");
        if (d.startsWith("+")) return "+" + d.substring(1).replace("+", "");
        if (d.startsWith("011")) return "+" + d.substring(3);
        if (d.length() == 11 && d.startsWith("1")) return "+" + d;
        if (d.length() == 10) return "+1" + d;
        return "INVALID";
    }
    public static void main(String[] a) {
        String[] in = { "(206) 555-0100", "+1 206 555 0100", "1-206-555-0100", "011 44 20 7946 0958", "555-0100" };
        StringBuilder sb = new StringBuilder();
        for (String s : in) sb.append(e164(s)).append(' ');
        System.out.println(sb.toString().trim());
    }
}`, options: ['+12065550100 +12065550100 +12065550100 +442079460958 INVALID', '+2065550100 +12065550100 +12065550100 +011442079460958 +5550100', '+12065550100 +12065550100 +12065550100 +442079460958 +15550100', '2065550100 12065550100 12065550100 442079460958 INVALID'], answer: 0, run: true, expect: '+12065550100 +12065550100 +12065550100 +442079460958 INVALID', explain: 'Three spellings collapse to one canonical number, which is what makes matching and deduplication possible. The 7-digit local form cannot be normalised without an area code, so it is rejected rather than guessed. Production code should use a maintained numbering-plan library.' },
    { kind: 'concept', q: 'A customer drops their phone in a lake and buys a new one. Their eSIM cannot be recovered. Which identifiers change on the line?', options: ['MSISDN only', 'IMEI, ICCID and usually IMSI; the MSISDN stays', 'Everything, including the account', 'Nothing'], answer: 1, explain: 'New hardware means a new IMEI and EID. A new eSIM profile has a new ICCID and normally a new IMSI and key. The number and the subscriber record stay, which is exactly why this operation needs strong authentication.' },
    { kind: 'concept', q: 'Which identifier does the network use to authenticate a subscription when a phone attaches?', options: ['MSISDN', 'IMEI', 'IMSI (in 5G, the SUPI sent concealed as a SUCI), with a secret key stored on the SIM', 'ICCID'], answer: 2, explain: 'Authentication is a challenge-response using a key shared between the SIM and the home subscriber database, looked up by IMSI. The phone number is only an attribute of the subscription.' },
    { kind: 'concept', q: 'What best describes the role of the NPAC in US number portability?', options: ['It is the losing operator’s billing system', 'The shared administration centre and database that records which operator currently serves each ported number, so calls can be routed', 'A device blocklist', 'A credit bureau'], answer: 1, explain: 'The Number Portability Administration Center holds the routing record (a location routing number) for ported numbers. When a port activates, the record changes and other networks start routing calls to the new operator.' },
    { kind: 'concept', q: 'A line is suspended for non-payment and also reported stolen. The customer pays the bill. What should happen?', options: ['Restore service immediately', 'Remove only the non-payment reason; the line stays suspended until the lost/stolen reason is cleared', 'Deactivate the line', 'Clear all suspensions'], answer: 1, explain: 'Suspension reasons are independent. Model them as a set of holds, each with its own owner and release rule. The line is active only when the set is empty.' }
  ],
  interview: [
    { q: 'Explain MSISDN, IMSI, ICCID and IMEI and what each identifies.', a: '<ul><li><b>MSISDN</b>: the phone number, E.164, up to 15 digits. How others reach the line. Can move between SIMs and operators.</li><li><b>IMSI</b>: the subscription on the SIM, MCC + MNC + MSIN, up to 15 digits. What the network authenticates.</li><li><b>ICCID</b>: the SIM card or eSIM profile serial, 19–20 digits with a Luhn digit. An inventory and logistics key.</li><li><b>IMEI</b>: the device, 15 digits (TAC + serial + Luhn digit). Used for blocklisting stolen devices and identifying the model.</li></ul>A fifth, <b>EID</b>, identifies the eSIM chip.', lvl: 'core' },
    { q: 'Describe the account hierarchy on a family plan.', a: 'A <b>billing account</b> owned by the account holder, who is financially responsible and passed the credit check. Under it several <b>subscribers</b> (lines), each with a user who may be a different person. <b>Authorised users</b> may make some changes but not, for example, port a number out or change ownership. Business customers add levels: enterprise → departments or cost centres → billing accounts → lines, with corporate-liable and individual-liable lines.', lvl: 'core' },
    { q: 'What are the states of a line and the transitions between them?', a: 'Typically: <b>pending/pre-activated</b> (ordered, SIM shipped, not yet in service) → <b>active</b> ↔ <b>suspended</b> (with reasons: non-payment, lost or stolen, customer-requested seasonal, fraud) → <b>deactivated</b> (cancelled or ported out). After deactivation the number goes to <b>ageing</b> and then back to the pool, unless it was ported out, in which case it now belongs to the other operator’s customer. Every transition stores reason, actor, channel and effective time.', lvl: 'core' },
    { q: 'Walk me through an activation.', a: '<ol><li>Identity and credit check on the account holder.</li><li>Order capture: plan, device, number choice (new or port-in).</li><li>Number assignment from the pool, or a port request to the losing operator.</li><li>SIM assignment: scan a physical SIM’s ICCID, or reserve an eSIM profile and produce an activation code.</li><li>Provisioning: create the subscriber in HSS/UDM with IMSI, MSISDN, service profile; set policy.</li><li>Billing: start recurring charges, prorated.</li><li>First attach: the device authenticates and the network records the IMEI.</li></ol>See <a href="tel-bss-oss.html">BSS &amp; OSS</a> for how the order is orchestrated.', lvl: 'core' },
    { q: 'How does number porting work in the US, and why do ports fail?', a: 'The <b>new</b> operator starts the port on the customer’s behalf. It sends a request to the old operator with the number and validation data. The old operator validates and confirms; the new operator activates the change in the NPAC, and networks route to the new operator. FCC rules require simple ports to complete within one business day; mobile-to-mobile ports usually take hours or less. Failures: wrong account number or port-out PIN, name or ZIP mismatch, a number lock on the account, the number being inactive at the old operator, or part of a multi-line or business account that needs extra handling.', fu: 'What must your system handle? Asynchronous responses, rejection reason codes, retries after correction, and a temporary number so service can start meanwhile.', lvl: 'deep' },
    { q: 'Why is the MSISDN a poor key, and what do you use instead?', a: 'It changes (number change), leaves (port-out), arrives with history elsewhere (port-in) and is reused by a different person after recycling. Use an immutable surrogate <b>subscriber id</b> for the line and an <b>account id</b> for the payer. Keep MSISDN, IMSI/ICCID and IMEI in effective-dated link tables. For matching external data that only carries a number (usage, portability files), resolve number → subscriber <b>as of the event time</b>.', lvl: 'core' },
    { q: 'How would you model these relationships in Postgres?', a: 'Tables <code>account</code>, <code>subscriber</code>, and assignment tables <code>subscriber_msisdn</code>, <code>subscriber_sim</code>, <code>subscriber_device</code>, each with a <code>tstzrange</code> validity. Exclusion constraints guarantee a number is held by at most one subscriber at a time and a subscriber has at most one current number. A status history table records state periods with reason codes. Never update an assignment in place: close the old range and insert a new one in the same transaction.', lvl: 'deep' },
    { q: 'What is an eSIM and how is a profile delivered?', a: 'An eSIM is a SIM chip (eUICC) built into the device that can hold downloadable operator profiles. In the consumer model the operator prepares a profile on an <b>SM-DP+</b> server; the device’s profile manager contacts that server, identified by an activation code or QR code, authenticates with the chip’s <b>EID</b>, downloads and installs the profile. The profile has its own ICCID and IMSI. No logistics, and transfers between devices become software flows, which is convenient and a new fraud surface.', lvl: 'deep' },
    { q: 'What is the difference between a SIM swap, a device change and a number change?', a: 'SIM swap: same number, new SIM (new ICCID and usually IMSI). Device change: same number and SIM, new IMEI. Number change: same SIM and device, new MSISDN. Only the SIM swap moves who receives calls and codes, so it and port-out carry the fraud controls. See <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.', lvl: 'core' },
    { q: 'What are device unlock and the IMEI blocklist?', a: 'A <b>locked</b> device only accepts SIMs of the selling operator, typically until it is paid off or a set period has passed; unlocking removes that restriction. A <b>blocklisted</b> IMEI has been reported lost, stolen or obtained by fraud. Operators share blocklists through a GSMA database so a blocked device is refused on other networks too. Both are states of the device, not of the line.', lvl: 'core' },
    { q: 'What changes about subscriber identity in 5G?', a: 'The permanent identifier is the <b>SUPI</b>, usually the IMSI. Unlike earlier generations, the device does not send it in clear: it encrypts it with the home network’s public key into a <b>SUCI</b>, so passive listeners cannot track subscribers by IMSI. After registration a temporary identifier (5G-GUTI) is used. For application systems the IMSI remains the key in the subscriber database.', lvl: 'deep' },
    { q: 'What is a transfer of responsibility?', a: 'A line (with its number) moves from one billing account to another: a child leaving a family plan, an employee taking a number from a company account. The receiving party needs a credit check; device instalment balances and promotions on the line must be settled, transferred or forfeited by rule; both parties must consent. In the model it is a new effective-dated account–subscriber link, not a cancel and re-add.', lvl: 'deep' }
  ],
  code: [
    { title: 'Effective-dated bindings (Postgres)', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE subscriber (
  subscriber_id  bigint PRIMARY KEY,            -- surrogate, never reused
  account_id     bigint NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriber_msisdn (
  subscriber_id  bigint NOT NULL REFERENCES subscriber,
  msisdn         text   NOT NULL CHECK (msisdn ~ '^\\+[1-9][0-9]{6,14}$'),   -- E.164
  valid          tstzrange NOT NULL,
  source         text   NOT NULL,                -- NEW, PORT_IN, NUMBER_CHANGE
  EXCLUDE USING gist (msisdn WITH =, valid WITH &&),          -- one holder per number at a time
  EXCLUDE USING gist (subscriber_id WITH =, valid WITH &&)    -- one number per line at a time
);

CREATE TABLE subscriber_sim (
  subscriber_id  bigint NOT NULL REFERENCES subscriber,
  iccid          text   NOT NULL CHECK (iccid ~ '^89[0-9]{17,18}$'),
  imsi           text   NOT NULL CHECK (imsi ~ '^[0-9]{14,15}$'),
  sim_type       text   NOT NULL CHECK (sim_type IN ('PHYSICAL','ESIM')),
  valid          tstzrange NOT NULL,
  EXCLUDE USING gist (imsi WITH =, valid WITH &&),
  EXCLUDE USING gist (subscriber_id WITH =, valid WITH &&)
);

-- SIM swap: close the old binding and open the new one in one transaction.
BEGIN;
UPDATE subscriber_sim
   SET valid = tstzrange(lower(valid), now())
 WHERE subscriber_id = 42 AND upper_inf(valid);
INSERT INTO subscriber_sim VALUES (42, '89019990000000001236', '310999012345678', 'ESIM', tstzrange(now(), NULL));
COMMIT;

-- Resolve a usage record: who held this IMSI when the event happened?
SELECT subscriber_id
FROM subscriber_sim
WHERE imsi = '310999012345678' AND valid @> timestamptz '2026-12-03 18:22:10+00';`, note: 'Exclusion constraints make “two customers hold the same number” impossible at the database level, even under concurrent writes.' },
    { title: 'Line state machine with suspension reasons (Java)', lang: 'java', code: `import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;

enum Hold { NON_PAY, LOST_STOLEN, SEASONAL, FRAUD }

sealed interface LineState {
    record PreActive() implements LineState {}
    record Active() implements LineState {}
    record Suspended(Set<Hold> holds) implements LineState {}
    record Deactivated(String reason, Instant at) implements LineState {}   // CANCEL, PORT_OUT, NON_PAY
}

record Line(long subscriberId, LineState state) {

    Line activate() {
        if (!(state instanceof LineState.PreActive)) throw new IllegalStateException("activate from " + state);
        return new Line(subscriberId, new LineState.Active());
    }

    Line suspend(Hold hold) {
        return switch (state) {
            case LineState.Active a -> new Line(subscriberId, new LineState.Suspended(EnumSet.of(hold)));
            case LineState.Suspended s -> {
                Set<Hold> h = EnumSet.copyOf(s.holds()); h.add(hold);
                yield new Line(subscriberId, new LineState.Suspended(h));
            }
            default -> throw new IllegalStateException("suspend from " + state);
        };
    }

    /** Removing one hold restores service only if no other hold remains. */
    Line release(Hold hold) {
        if (!(state instanceof LineState.Suspended s)) return this;          // idempotent
        Set<Hold> h = EnumSet.copyOf(s.holds()); h.remove(hold);
        return new Line(subscriberId, h.isEmpty() ? new LineState.Active() : new LineState.Suspended(h));
    }

    Line deactivate(String reason, Instant at) {
        if (state instanceof LineState.Deactivated) return this;             // idempotent
        return new Line(subscriberId, new LineState.Deactivated(reason, at));
    }
}`, note: 'Holds as a set solve the “paid the bill but the phone is still reported stolen” case, and make release commands safe to repeat.' }
  ]
});
