IA.register({
  track: 'domain',
  slug: 're-underwriting-exposure',
  title: 'Underwriting, exposure & specialty lines',
  tagline: 'Two questions decide every risk: <b>is this one good?</b> (underwriting) and <b>can we still afford one more like it?</b> (exposure control). The second is the harder system, because a storm, a cloud outage or one bankrupt company can hit a hundred contracts that nobody ever looked at together.',
  tldr: {
    problem: 'Each underwriter sees one deal at a time and each deal looks fine. The danger is in the sum: 60 good contracts in one flood plain, or 400 cyber policies that all depend on the same cloud provider. If the system adds them up once a month in a spreadsheet, the limit is broken long before anyone sees it.',
    model: 'Flow: <b>submission → triage → analysis and price → authority check → quote → bind → monitor</b>. Two controls sit across it. <b>Authority</b>: who may accept what, and when a <b>referral</b> to someone senior is needed. <b>Capacity</b>: a maximum per <b>event</b>, per <b>zone</b> and per <b>insured</b>, checked at quote and again, atomically, at bind.',
    hook: '“Underwriting asks what one risk costs. Exposure management asks what <b>one bad day</b> costs, across everything we have signed.”',
    facts: [
      { v: '3 keys', l: 'every signed share should be addable by event or zone, by insured (or insured group) and by contract' },
      { v: 'PML ≤ aggregate', l: 'the aggregate limit is the most that can contractually be lost in a zone; the PML is a modelled loss at a chosen return period and is normally far lower' },
      { v: '31 March 2023', l: 'from this date Lloyd’s has required standalone cyber policies to carry an exclusion for losses from state-backed cyber attacks that meets its minimum terms' }
    ]
  },
  intro: {
    what: '<b>Underwriting</b> is the decision to accept a risk, at what price and on which terms. In reinsurance the “risk” is another insurer’s portfolio or one very large object. <b>Exposure management</b> (or <b>accumulation control</b>) adds up everything that can be hit by the same cause, and compares it with a limit that the board has set. The treaty forms are in <a href="re-treaty-types.html">Treaty types</a>, the calendar of a renewal in <a href="re-contract-lifecycle.html">Contract lifecycle</a>, and the modelling of storms and earthquakes in <a href="re-cat-pricing-capital.html">Cat modelling</a>. This page covers what sits between them: who may say yes, and how much is already on the books.',
    analogy: { icon: '🛶', title: 'Loading a ferry', text: 'The harbour officer checks each lorry: papers, weight, dangerous goods. That is underwriting. The captain watches something else: the total weight, and whether all the heavy lorries stand on the same side. Every lorry can be in perfect order and the ferry still capsizes. That is accumulation. And the captain must count the lorries that have been <b>promised</b> a place, not only those already on board.' },
    steps: [
      { t: 'Submission arrives', d: 'A broker sends an email with a slip, a spreadsheet of locations and a loss history. First actions: identify the insured and the cedent, check for duplicates (the same deal often comes from two brokers), and run <a href="sanc-screening.html">sanctions screening</a>.' },
      { t: 'Triage against appetite', d: '<b>Risk appetite</b> is the written statement of what the company wants: lines, countries, sizes, exclusions. Submissions outside it are declined within hours. The rest is ranked, so that people spend their time on the deals most likely to be good and to be won.' },
      { t: 'Analyse and price', d: 'The underwriter studies the exposure and the loss record; the actuary or a tool gives a <b>technical price</b>. The ratio of offered price to technical price is the <b>price adequacy</b>: 95 offered for a technical 100 is 95%.' },
      { t: 'Check authority', d: 'Each underwriter has a personal <b>letter of authority</b>: classes, territories, maximum line, minimum price adequacy. Anything outside is a <b>referral</b> to a person with more authority. Some things nobody may do: a <b>hard stop</b>.' },
      { t: 'Check capacity', d: 'What does this share add to the worst event, the zone and the insured? The system adds the new exposure to what is bound <b>and</b> to what is already quoted, and compares with the limit.' },
      { t: 'Quote', d: 'Terms go out with a validity date. A quote is a promise, so capacity is <b>reserved</b> until it is accepted, declined or expired.' },
      { t: 'Bind', d: 'The acceptance is legally binding. The capacity check runs again in the same transaction that turns the reservation into used capacity. Decision, price, data and approvals are stored as they were at that moment.' },
      { t: 'Monitor and steer', d: 'Exposure changes after binding: values grow, companies merge, cedents write more. Reports show usage per zone and return on capital per segment. Next year’s appetite is set from them.' }
    ],
    widget: 're-underwriting-exposure-intro',
    terms: [
      ['submission', 'The package of documents and data with which a broker or cedent asks for a quote.'],
      ['referral', 'Passing a decision to someone with higher authority, with the reason recorded.'],
      ['line', 'The amount or share of a risk that a company accepts.'],
      ['accumulation', 'Many contracts exposed to one cause of loss.'],
      ['aggregate (exposed) limit', 'The sum of our shares of all limits in a zone. The contractual worst case for that zone.'],
      ['PML', 'Probable maximum loss: the modelled loss at a stated return period.'],
      ['clash', 'One event producing losses under several policies or lines, for example a collapsed bridge that hits the engineer, the builder and the owner.'],
      ['binding authority (binder)', 'A contract by which an insurer lets another firm accept risks in its name, within limits.'],
      ['MGA / coverholder', 'The firm that receives such authority: managing general agent in the US and elsewhere, <b>coverholder</b> at Lloyd’s.'],
      ['fronting', 'A licensed insurer issues the policy but passes nearly all the risk to someone else by reinsurance, for a fee.'],
      ['captive', 'An insurance company owned by a non-insurance group to insure its own risks.'],
      ['silent (non-affirmative) cyber', 'Cyber losses under policies that neither include nor exclude them clearly.']
    ]
  },
  visual: {
    title: 'The capacity board: bind, refer or decline',
    caption: 'Eight submissions wait in the queue. For each one the engine compares your personal authority and the capacity of every zone it touches. It binds automatically, refers with a reason, or declines. On a referral you decide: approve it, cut the line until it fits, or pass. Watch the last bar. The cloud provider is not a place on a map, but it fills up like one.'
  },
  gotchas: [
    { trap: 'Capacity checked at quote but not at bind', why: 'Ten underwriters quote on Monday against the same free 40m. Each sees enough room. On Friday six quotes are accepted, 70m is bound. Every single check was correct when it was made.', fix: 'Reserve capacity when quoting, with an expiry date, and re-check at bind inside one database transaction. If fewer quotes convert than are sent, count open quotes at an agreed hit ratio and show both numbers.' },
    { trap: 'Exposure stored at 100% instead of at our share', why: 'A 50m xs 50m layer with a signed line of 16% exposes us to 8m, not 50m. Mixing both in one column makes the zone total useless. The reverse error, storing the written 20% line after it was signed down to 16%, overstates by a quarter.', fix: 'Store the 100% terms and the signed share, derive our exposure. Recalculate when the signed line arrives. Add the reinstatement: with one reinstatement the layer can cost 16m in a year, although each event costs at most 8m.' },
    { trap: 'Confusing PML with the aggregate limit', why: 'A coastal zone has 300m of aggregate limits and a 1-in-250 PML of 90m. Someone reports “our maximum loss is 90m”. It is not a maximum: it is a modelled number that is exceeded with a 0.4% chance per year, and a model can be wrong.', fix: 'Set limits on both. The aggregate catches what the model misses, the PML steers the daily business. Print return period, model version and gross or net next to each PML.' },
    { trap: 'One insured, five doors', why: 'A large manufacturer is insured facultatively for property, through two cedents’ treaties, under a cyber policy and under directors’ liability. Five systems, five spellings of the name. If it fails or burns, all pay.', fix: 'Resolve parties to one <b>group</b> with a stable id and add exposure per group across lines. The matching problem is described in <a href="sanc-entity-resolution.html">entity resolution</a>. For treaties, ask cedents for their largest risks by name.' },
    { trap: 'Accumulation only by geography', why: 'Cyber, credit and supply-chain risks do not follow postcodes. Hundreds of insured companies in 30 countries can stop on the same morning because one cloud region or one widely used software update fails.', fix: 'Store dependencies as data: cloud provider, region, key software, main supplier. Define scenarios (provider X down for 24 hours) and run them against the book. Treat “unknown provider” as its own bucket, not as zero.' },
    { trap: 'Silence in the wording', why: 'A property policy says nothing about cyber. Malware stops a cooling system and the plant burns. Is it covered? If neither the underwriter nor the exposure system asked, the premium is zero and the accumulation is invisible.', fix: 'Keep a field for each critical topic: cyber, war, pandemic, nuclear, sanctions, with the values EXCLUDED, INCLUDED, LIMITED or SILENT. Refer anything that is SILENT. Extracting these fields from documents is covered in <a href="re-data-automation.html">Data standards, documents & automation</a>.' },
    { trap: 'Delegated business seen three months late', why: 'An MGA writes hundreds of small risks per week under your name and reports them in a monthly or quarterly bordereau. The capacity board shows the position of last quarter.', fix: 'Count the <b>full</b> permitted amount per zone of each binder as used from day one, or get risk data at bind through an API. Give binders their own limits: per risk, per zone, total premium. Alert when reported income reaches 80% of the agreed maximum.' },
    { trap: 'Treating a fronted risk as no risk', why: 'The front passes 95% to a captive or an investor by reinsurance. The policyholder still has a contract with the front only. If the captive does not pay, the front owes 100%.', fix: 'Show gross and net side by side. Turn the ceded part into <b>credit exposure</b> to the captive, secure it with collateral, and compare the collateral with the reserves each quarter.' }
  ],
  scenarios: [
    { title: 'Two binds, one capacity', symptom: 'The Gulf wind zone has a limit of 100m and shows 104m used on Monday morning. Two underwriters in two offices bound a treaty within the same second on Friday evening. Both saw “free: 9m”.', cause: 'The service read the used amount, compared it in Java and then wrote the new row. Under the default isolation level both transactions read the same old value. This is a classic check-then-act race.', fix: 'Let the database decide in one statement: a conditional update that only succeeds when the result stays within the limit. Zero rows updated means refused. Update zones in a fixed order to avoid deadlocks when one contract touches several.', fixCode: `UPDATE capacity
SET    used = used + 8000000
WHERE  bucket_id = 'WIND-GULF' AND uw_year = 2027
AND    used + reserved + 8000000 <= max_amount
RETURNING used, max_amount;      -- no row returned = no capacity`, lang: 'sql' },
    { title: 'A cloud outage with claims from 31 countries', symptom: 'A provider’s region fails for 26 hours. Within a week 180 insured companies notify business interruption losses. The accumulation report had shown the cyber book as “well diversified by country and industry”.', cause: 'The report grouped by country of the insured. The common dependency, one provider region, was collected on the application form as free text and never loaded.', fix: 'Normalise providers to a reference list and load it for every risk; estimate the missing ones from technical scans or market shares and flag them as estimated. Limit the sum per provider. Look at the policy terms: the <b>waiting period</b> (often stated in hours) decides how many of the 26 hours count.' },
    { title: 'The binder that wrote the wrong business', symptom: 'An audit finds that a coverholder accepted 40 restaurants with open-flame kitchens. The binder allows offices and shops only. Several have had fires.', cause: 'The monthly bordereau carried the occupancy code, but the check was manual and done on samples. The claims were paid before anyone noticed.', fix: 'Express the binder’s limits as rules (occupancy, territory, maximum sum insured, period, premium cap) and run them on every bordereau row on the day it arrives. Breaches open a case with the coverholder. Whether the insurer can refuse the policy is a legal question; towards the customer it is often bound, and the recourse is against the coverholder.' },
    { title: 'War clause on one side only', symptom: 'A cyber attack later attributed to a state hits several insureds. The original policies contain an older, narrow war exclusion and pay. The reinsurance treaty has a newer, wider exclusion. The cedent is left with a gap of 22m.', cause: 'The treaty wording was replaced at renewal. Nobody compared the exclusions with those in the underlying policies, so the two contracts stopped being <b>back to back</b>.', fix: 'Store clause references and versions for policies and treaties and compare them automatically at each renewal. Show the underwriter a list of mismatches: excluded above, covered below. For attribution, read what the clause says about who decides and by what evidence.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A zone has a limit of 100m and 70m used. Up to 80% usage binds automatically, up to 100% needs a referral, above is declined. Referred and declined risks are not booked. Requests: 8, 15, 20, 25, 30, 2 (in m). What does this print?', code: `import java.util.List;

public class Main {
    enum Decision { BIND, REFER, DECLINE }

    static Decision decide(int used, int line, int limit) {
        int after = used + line;
        if (after > limit) return Decision.DECLINE;
        return after * 100 <= limit * 80 ? Decision.BIND : Decision.REFER;
    }

    public static void main(String[] a) {
        int limit = 100, used = 70;
        StringBuilder sb = new StringBuilder();
        for (int line : List.of(8, 15, 20, 25, 30, 2)) {
            Decision d = decide(used, line, limit);
            if (d == Decision.BIND) used += line;
            sb.append(d.name().charAt(0));
        }
        System.out.println(sb + " used=" + used);
    }
}`, options: ['BRRDDB used=80', 'BRRRDB used=80', 'BRDDDD used=93', 'BBDDDB used=95'], answer: 0, run: true, expect: 'BRRDDB used=80', explain: '8 → 78, bind. 15 → 93, refer. 20 → 98, refer. 25 → 103 and 30 → 108, decline. 2 → 80, exactly at the threshold, bind. Because referred risks are not counted, two referrals of 15 and 20 are open at the same time, but only one can be approved: 78 + 15 + 20 = 113. This is why open referrals and quotes need a reservation.' },
    { kind: 'predict', q: 'One industrial group reaches the reinsurer by three contracts: a facultative share of 10% of 200m; a 40% quota share of a cedent that holds 25m on the group; and 15% of a per-risk layer 20m xs 10m of another cedent. The maximum per insured group is 30m. What does this print (in thousands)?', code: `import java.util.Map;
import java.util.TreeMap;

public class Main {
    static long pct(long amount, int share) { return amount * share / 100; }

    public static void main(String[] a) {
        Map<String, Long> exposure = new TreeMap<>();
        exposure.put("fac", pct(200_000, 10));
        exposure.put("quotaShare", pct(25_000, 40));
        long loss = 45_000, retention = 10_000, limit = 20_000;    // the group's total loss at cedent 2
        exposure.put("xol", pct(Math.min(Math.max(loss - retention, 0), limit), 15));
        long total = exposure.values().stream().mapToLong(Long::longValue).sum();
        System.out.println(exposure + " " + total + (total > 30_000 ? " BREACH" : " OK"));
    }
}`, options: ['{fac=20000, quotaShare=10000, xol=5250} 35250 BREACH', '{fac=20000, quotaShare=10000, xol=3000} 33000 BREACH', '{fac=20000, quotaShare=10000, xol=3000} 30000 OK', '{fac=200000, quotaShare=25000, xol=20000} 245000 BREACH'], answer: 1, run: true, expect: '{fac=20000, quotaShare=10000, xol=3000} 33000 BREACH', explain: '10% of 200m = 20m. 40% of 25m = 10m. The layer pays at most 20m, 15% of it is <b>3m</b> (not 15% of the 35m above the retention). Total 33m, above the 30m maximum. Each contract passes on its own; only the sum per group shows the breach.' },
    { kind: 'predict', q: 'A cyber scenario: one cloud provider fails. 200 insureds depend on it, each loses 15 000 per hour, the waiting period is 8 hours, the policy limit is 500 000 and our share is 25%. What is our loss for a 24-hour and a 48-hour outage?', code: `public class Main {
    static long ourLoss(int hours) {
        long perInsured = Math.min(Math.max(hours - 8, 0) * 15_000L, 500_000L);
        return perInsured * 200 * 25 / 100;
    }

    public static void main(String[] a) {
        System.out.println(ourLoss(24) + " " + ourLoss(48));
    }
}`, options: ['18000000 36000000', '12000000 30000000', '12000000 25000000', '48000000 100000000'], answer: 2, run: true, expect: '12000000 25000000', explain: '24 hours: 16 paid hours × 15 000 = 240 000 per insured; × 200 = 48m; our 25% = <b>12m</b>. 48 hours: 40 × 15 000 = 600 000, capped at 500 000; × 200 = 100m; our share <b>25m</b>. Waiting period and limit shape the loss. Unlike a storm, this “event” has no map: the 200 insureds may sit in 30 countries.' },
    { kind: 'concept', q: 'Two submissions each promise an expected margin of 1.0m. One adds 12m of required capital because it sits in the peak wind zone, the other adds 4m because it is in a region where the company has little. Which statement is right?', options: ['They are equally attractive', 'The first is better because it uses capacity fully', 'The second earns 25% on the added capital, the first about 8%: portfolio steering prefers the second at the same price', 'Capital has nothing to do with underwriting'], answer: 2, explain: '1.0 ÷ 4 = 25%, 1.0 ÷ 12 = 8.3%. The <b>marginal</b> contribution to the tail of the portfolio decides, not the size of the deal alone. This is why the same treaty is worth more to one reinsurer than to another. The measure behind it is explained in <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>.' },
    { kind: 'concept', q: 'A company owns a captive. It needs a locally licensed policy in a country where the captive has no licence. A local insurer issues the policy and reinsures 100% to the captive. The captive becomes insolvent after a large claim. Who owes the policyholder?', options: ['The captive only', 'Nobody: the risk was ceded 100%', 'The broker', 'The local (fronting) insurer, in full'], answer: 3, explain: 'The policy is a contract with the <b>front</b>. Reinsurance does not change the front’s duty, as with every cession (see <a href="re-insurance-basics.html">basics</a>). The front’s risk is therefore credit risk on the captive, and this is why it asks for collateral such as a trust account or a letter of credit.' },
    { kind: 'concept', q: 'A bridge collapses during construction. The builder’s engineering policy, the design firm’s professional liability policy and the steel supplier’s product liability policy all pay. All three are reinsured by the same company. What is this called?', options: ['Silent cyber', 'A clash loss', 'A reinstatement', 'Signing down'], answer: 1, explain: '<b>Clash</b>: one cause, several policies or lines. Casualty reinsurers sell special clash covers for it. The exposure system must therefore be able to join by project or event across lines of business, not only within one.' },
    { kind: 'concept', q: 'Which control best protects an insurer that delegates underwriting to an MGA?', options: ['An annual meeting', 'Written limits in the binder, automatic rule checks on every reported risk, and regular audits', 'A lower commission', 'Asking the MGA to screen itself'], answer: 1, explain: 'The insurer carries the risk and the regulatory duty even though someone else says yes. So limits must be written (class, territory, maximum sum insured, premium cap), data must arrive at row level and be tested against them, and an audit must check that files match the reports.' }
  ],
  interview: [
    { q: 'Walk me through a submission from inbox to bound contract.', a: '<p>Broker email → register the submission, link to insured and cedent, detect duplicates → sanctions check → <b>triage</b> against appetite → data cleaning, model run, price → <b>authority</b> check → <b>capacity</b> check and reservation → quote with validity date → negotiation → bind: final capacity check, documents, signed share → hand-over to contract administration. Each step stores who decided, on which data and with which reason. For the later life of the contract see <a href="re-contract-lifecycle.html">Contract lifecycle</a>.</p>', lvl: 'core' },
    { q: 'What is the difference between risk appetite, limits and authority?', a: '<ul><li><b>Appetite</b>: what we want, in words and targets. “Grow in renewable energy; no offshore drilling in area X.”</li><li><b>Limit / capacity</b>: how much of a cause of loss the company may hold in total. “Wind Gulf 100m per event, net.”</li><li><b>Authority</b>: what one person may accept alone. “Property treaty, Europe, up to 10m line, price adequacy at least 95%.”</li></ul><p>A deal must pass all three. The system should say which one failed, because the next action differs: decline, find capacity, or refer.</p>', lvl: 'core' },
    { q: 'How do you design a referral engine?', a: '<p>A list of rules, each returning PASS, REFER or STOP with a reason, a rule id and the required approver level. Collect <b>all</b> results; do not stop at the first, because the approver needs the complete picture. The rules are data with effective dates. An approval names the exact version of the terms; if price or share changes later, it expires. Self-approval is impossible by design. Keep statistics: a rule that refers 40% of cases and is always approved is badly calibrated.</p>', fu: 'Where does an AI agent fit? Preparing the referral: collecting facts, comparing with last year, drafting the summary with links to the source pages. The approval stays with a named person.', lvl: 'deep' },
    { q: 'Explain accumulation control. Which dimensions do you control?', a: '<ul><li><b>Per event / peril zone</b>: wind, earthquake, flood; sum of limits and modelled PML.</li><li><b>Per insured or group</b>: across facultative, treaty and all lines.</li><li><b>Per location or object</b>: one port, one tower, one aircraft, one ship.</li><li><b>Per non-geographic cause</b>: cloud provider, software, supplier, one drug or chemical in liability.</li><li><b>Per counterparty</b>: retrocessionaires and fronted partners (credit).</li><li><b>Terror and conflagration</b>: everything within a circle of, for example, 250 metres around a point.</li></ul>', lvl: 'core' },
    { q: 'PML or aggregate limit: which one should the limit use?', a: '<p>Both, for different purposes. The <b>aggregate</b> is simple, needs no model and is the contractual worst case for one event in that zone (before reinstatements). It is too strict for daily steering, because no storm destroys everything. The <b>PML</b> is realistic but depends on model, return period and data quality. Typical set-up: PML limits drive decisions, aggregate limits act as a backstop, and for causes without a good model (cyber, terror) the aggregate or a fixed <b>scenario</b> is all there is.</p>', lvl: 'core' },
    { q: 'How would you build a real-time capacity check?', a: '<p>One row per bucket (zone, insured group, provider) and year with maximum, used and reserved. A reservation is a row with amount, quote id and expiry. Reserve and bind use a <b>conditional atomic update</b>. A contract that touches several buckets takes them in sorted order in one transaction; if one refuses, all roll back. A job releases expired reservations. The buckets are a fast copy: every night they are rebuilt from the contracts and compared, and a difference is an incident. Heavy model runs (PML) are asynchronous; at bind time use a pre-computed marginal factor per zone.</p>', fu: 'Why not just SUM() over contracts at bind? It is correct only with a lock or serialisable isolation, and it gets slow. The counter row gives you the lock for free.', lvl: 'deep' },
    { q: 'Give me a one-line view of the main specialty lines.', a: '<ul><li><b>Marine</b>: hull (the ship), cargo (the goods), liability of shipowners. Cargo accumulates unseen in ports and warehouses; the trade documents are in <a href="sanc-shipping-trade.html">Shipping & trade</a>.</li><li><b>Aviation</b>: few, very large losses; hull and passenger liability in one event; one faulty part can ground a type worldwide.</li><li><b>Energy and engineering</b>: construction all risks, power, offshore. Projects run for years, and the value at risk is highest near completion.</li><li><b>Casualty</b>: general, product and professional liability, motor liability. Long tail, exposed to court awards and new causes such as chemicals.</li><li><b>Cyber</b>: data breach, ransomware, business interruption. Young data, a changing threat, strong accumulation.</li><li><b>Credit and surety</b>: next question.</li></ul>', lvl: 'core' },
    { q: 'What is special about credit and surety?', a: '<p><b>Trade credit insurance</b> pays when buyers do not pay their invoices. <b>Surety</b> is a guarantee: the surety company promises a project owner that a contractor will perform, and it has the right to get its money back from the contractor. So there are three parties, and the underwriting looks like bank lending (see <a href="bank-lending-credit.html">Lending & credit</a>). Both follow the economic cycle: many small losses arrive together in a recession, although they look independent in good years. Exposure is controlled per obligor group and per country.</p>', lvl: 'deep' },
    { q: 'Why is cyber accumulation so hard?', a: '<p>There is no geography and little loss history, and the attacker adapts. One event can hit everyone who uses the same provider, software or supplier. It can be malicious or an accident: the faulty security-software update of 19 July 2024 stopped Windows machines around the world without any attack. Control means collecting dependencies, running scenarios (cloud outage, mass ransomware, mass data theft), limiting per provider, using waiting periods and sub-limits, and clear exclusions for infrastructure failure and war.</p>', lvl: 'core' },
    { q: 'What do “silent cyber” and the cyber war exclusions mean?', a: '<p><b>Silent cyber</b>: older property or liability policies do not mention cyber, so a cyber-triggered loss may be covered without premium. Lloyd’s required its market to make policies clear, by excluding or by expressly covering it, phased in from 1 January 2020 with first-party property first.</p><p><b>War</b>: traditional exclusions speak of war between states and do not fit cyber operations. Lloyd’s Market Bulletin Y5381 (August 2022) therefore asked for suitable exclusions for state-backed attacks in standalone cyber policies starting on or after 31 March 2023, on top of any war exclusion, including how <b>attribution</b> to a state is decided. The Lloyd’s Market Association published model clauses. Which version is in a contract must be read from the contract.</p>', lvl: 'deep' },
    { q: 'What does a sanctions clause do?', a: '<p>It says that the (re)insurer gives no cover and pays no claim to the extent that doing so would expose it to sanctions, in the common market wording under UN, EU, UK or US rules. It is widely read as a <b>suspension</b>: the duty is on hold while the sanction applies. In October 2023 the Lloyd’s Market Association published a newer clause with more explicit suspension wording. For systems: the clause does not replace screening. Parties, vessels and payments are screened at quote, at bind, at claim and on every list change. See <a href="sanc-basics.html">Sanctions basics</a>.</p>', lvl: 'core' },
    { q: 'Explain MGA, coverholder, fronting and captive.', a: '<ul><li><b>MGA</b> (managing general agent): underwrites and often handles policies and claims for an insurer that carries the risk. <b>Coverholder</b> is the Lloyd’s word for a firm acting under a binding authority.</li><li><b>Fronting carrier</b>: has licences and a rating, issues the policy, cedes most of the risk to reinsurers or investors, keeps a fee and the credit risk.</li><li><b>Captive</b>: owned by the insured group. It keeps predictable losses inside the group and gets direct access to reinsurers.</li></ul><p>A frequent modern chain: MGA finds and prices the risk → fronting carrier issues the policy → a panel of reinsurers carries it. Three contracts, three data feeds, and the reinsurer is furthest from the data.</p>', fu: 'What would you ask for as the reinsurer? Row-level risk and claims data on a fixed schedule, audit rights, a cap on premium, and a commission that depends on results so that interests are aligned.', lvl: 'core' },
    { q: 'How is Lloyd’s of London organised, in principle?', a: '<p>Lloyd’s is a <b>market</b>, not an insurance company. <b>Members</b> provide capital, mostly companies. They join <b>syndicates</b>, which accept the risks; a syndicate is not a legal entity. Each syndicate is run by a <b>managing agent</b>, which employs the underwriters. <b>Brokers</b> bring business, <b>coverholders</b> write it locally under binding authorities. Members are liable for their own share only, not for each other’s. Security comes in three links: the premium trust funds of the syndicates, the members’ own <b>Funds at Lloyd’s</b>, and central assets including the <b>Central Fund</b>. In data terms: a “Lloyd’s” line is a list of syndicate numbers and years, each with its share.</p>', lvl: 'deep' },
    { q: 'How would you use machine learning and AI agents in underwriting?', a: '<p><b>Triage</b>: a model ranks submissions by fit and by chance to win. Beware: past wins reflect past choices, and the model may only repeat them. <b>Data completion</b>: propose construction type or occupancy, marked as estimated. <b>Document reading</b>: a Python agent with tools (read slip, look up party, fetch expiring terms, call the capacity service) builds a draft underwriting file with evidence links. <b>Guardrails</b>: the agent has read access plus “create draft”; reserve and bind need a human. Log prompts, sources and outputs with the file.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Underwriting and accumulation practice is described in general terms. For dated market rules I used search results in December 2026 and saw <b>search extracts, not the full documents</b>. Exposure limits and prices are invented examples.</p><ul><li><a href="https://assets.lloyds.com/media/e9a4058c-4c25-48d6-99d3-0c466987e099/Y5381%20Market%20Bulletin%20-%20Cyber-attack%20exclusions.pdf" target="_blank" rel="noopener">Lloyd’s Market Bulletin Y5381, cyber-attack exclusions (August 2022)</a></li><li><a href="https://lmalloyds.com/specialist-areas/underwriting/wordings/cyber-war-clauses/" target="_blank" rel="noopener">Lloyd’s Market Association, cyber war clauses</a></li><li><a href="https://assets.lloyds.com/assets/y5277-update-providing-clarity-for-lloyds-customers-on-coverage-for-cyber-exposures/1/Y5277%20Update%20%20Providing%20clarity%20for%20Lloyds%20customers%20on%20coverage%20for%20cyber%20exposures.pdf" target="_blank" rel="noopener">Lloyd’s Market Bulletin Y5277, clarity on cyber cover (update of Y5258)</a></li><li><a href="https://dacbeachcroft.com/en/What-we-think/Updated-LMA-sanctions-clauses-avoiding-unintended-exposure-as-the-geopolitical-tectonic-plates" target="_blank" rel="noopener">DAC Beachcroft, updated LMA sanctions clauses</a></li><li><a href="https://www.lloyds.com/about-lloyds/our-market/lloyds-market" target="_blank" rel="noopener">Lloyd’s, the Lloyd’s market</a> and <a href="https://www.gov.uk/hmrc-internal-manuals/lloyds-manual/llm1000" target="_blank" rel="noopener">HMRC Lloyd’s Manual, introduction</a></li><li><a href="https://www.irmi.com/term/insurance-definitions/fronting" target="_blank" rel="noopener">IRMI glossary, fronting</a></li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Capacity ledger with reservations (Postgres)', lang: 'sql', code: `CREATE TABLE capacity (
  bucket_id   text NOT NULL,               -- 'WIND-GULF', 'GROUP-4711', 'CLOUD-A/EU-1'
  uw_year     int  NOT NULL,
  dimension   text NOT NULL CHECK (dimension IN ('ZONE','INSURED','PROVIDER','LOCATION')),
  max_amount  numeric(18,2) NOT NULL,
  used        numeric(18,2) NOT NULL DEFAULT 0,
  reserved    numeric(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket_id, uw_year),
  CHECK (used >= 0 AND reserved >= 0),
  CHECK (used + reserved <= max_amount)     -- last line of defence; a raised limit is an explicit change
);

CREATE TABLE capacity_reservation (
  quote_id    bigint NOT NULL,
  bucket_id   text   NOT NULL,
  uw_year     int    NOT NULL,
  amount      numeric(18,2) NOT NULL CHECK (amount > 0),
  expires_at  timestamptz NOT NULL,
  status      text NOT NULL CHECK (status IN ('OPEN','BOUND','RELEASED')),
  PRIMARY KEY (quote_id, bucket_id),
  FOREIGN KEY (bucket_id, uw_year) REFERENCES capacity
);

-- Reserve: both statements in one transaction, buckets in sorted order.
WITH ok AS (
  UPDATE capacity SET reserved = reserved + :amount
  WHERE  bucket_id = :bucket AND uw_year = :year
  AND    used + reserved + :amount <= max_amount
  RETURNING bucket_id, uw_year)
INSERT INTO capacity_reservation
SELECT :quote, bucket_id, uw_year, :amount, now() + interval '14 days', 'OPEN' FROM ok;
-- 0 rows inserted = refused: roll back the whole quote

-- Bind: move from reserved to used, exactly once, and only if not yet expired.
WITH r AS (
  UPDATE capacity_reservation SET status = 'BOUND'
  WHERE  quote_id = :quote AND status = 'OPEN' AND expires_at > now()
  RETURNING bucket_id, uw_year, amount)
UPDATE capacity c SET reserved = c.reserved - r.amount, used = c.used + r.amount
FROM r WHERE c.bucket_id = r.bucket_id AND c.uw_year = r.uw_year;

-- Nightly control: the counters must equal the contracts.
SELECT c.bucket_id, c.used, coalesce(sum(e.our_exposure), 0) AS from_contracts
FROM capacity c
LEFT JOIN contract_exposure e ON e.bucket_id = c.bucket_id AND e.uw_year = c.uw_year AND e.status = 'BOUND'
GROUP BY c.bucket_id, c.uw_year, c.used
HAVING c.used <> coalesce(sum(e.our_exposure), 0);`, note: 'The status change from OPEN to BOUND makes a repeated bind request harmless: the second call finds no open reservation. A share that is signed down later releases the difference as its own movement.' },
    { title: 'Authority rules that collect all reasons (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;

enum Level { NONE, UNDERWRITER, SENIOR, CHIEF_UNDERWRITER, NOBODY }

record Finding(String ruleId, Level needs, String reason) { }

record Authority(String person, Set<String> classes, Set<String> territories,
                 BigDecimal maxLine, BigDecimal minPriceAdequacy) { }

/** ourLine = our share of the limit, assuming it signs as written; adequacy = offered price / technical price. */
record Deal(String lineOfBusiness, String territory, BigDecimal ourLine, BigDecimal priceAdequacy,
            String cyberWording, boolean sanctionsHit) { }

record Decision(Level needs, List<Finding> findings) {
    boolean canBind(Level own) { return needs != Level.NOBODY && own.compareTo(needs) >= 0; }
}

final class AuthorityEngine {
    static Decision check(Deal d, Authority a) {
        List<Function<Deal, Optional<Finding>>> rules = List.of(
            x -> when(x.sanctionsHit(), "SANC-1", Level.NOBODY, "open sanctions alert, no bind"),
            x -> when(!a.classes().contains(x.lineOfBusiness()), "AUTH-1", Level.SENIOR, "class not in own authority"),
            x -> when(!a.territories().contains(x.territory()), "AUTH-2", Level.SENIOR, "territory not in own authority"),
            x -> when(x.ourLine().compareTo(a.maxLine()) > 0, "AUTH-3", Level.SENIOR, "line above " + a.maxLine()),
            x -> when(x.priceAdequacy().compareTo(a.minPriceAdequacy()) < 0, "PRICE-1", Level.CHIEF_UNDERWRITER,
                      "price adequacy " + x.priceAdequacy() + " below " + a.minPriceAdequacy()),
            x -> when("SILENT".equals(x.cyberWording()), "WORD-1", Level.SENIOR, "wording is silent on cyber"));
        List<Finding> findings = rules.stream().map(r -> r.apply(d)).flatMap(Optional::stream).toList();
        Level needs = findings.stream().map(Finding::needs).max(Comparator.naturalOrder()).orElse(Level.UNDERWRITER);
        return new Decision(needs, findings);
    }

    private static Optional<Finding> when(boolean hit, String id, Level needs, String reason) {
        return hit ? Optional.of(new Finding(id, needs, reason)) : Optional.empty();
    }
}`, note: 'The highest required level wins, and the approver sees every finding. In production the rules and the authority records are versioned data, and the decision stores their versions.' },
    { title: 'Exposure inside one scenario footprint (Postgres)', lang: 'sql', code: `-- risk_exposure(contract_id, insured_group, line_of_business, lat, lon, our_limit, cloud_provider, uw_year)

-- 1. Conflagration / terror: our limits within 250 m of any insured location, all lines of business.
--    Distance on a sphere with the haversine formula; 6371000 m = mean earth radius.
SELECT c.contract_id AS centre, sum(e.our_limit) AS within_250m, count(DISTINCT e.insured_group) AS insureds
FROM   risk_exposure c
JOIN   risk_exposure e ON e.uw_year = c.uw_year
 AND   e.lat BETWEEN c.lat - 0.0023 AND c.lat + 0.0023          -- cheap pre-filter, index on (uw_year, lat)
 AND   2 * 6371000 * asin(sqrt(
         power(sin(radians(e.lat - c.lat) / 2), 2) +
         cos(radians(c.lat)) * cos(radians(e.lat)) * power(sin(radians(e.lon - c.lon) / 2), 2))) <= 250
WHERE  c.uw_year = 2027
GROUP  BY c.contract_id
ORDER  BY within_250m DESC
LIMIT  20;

-- 2. Non-geographic: per cloud provider, with the unknown bucket shown and not hidden.
SELECT coalesce(cloud_provider, 'UNKNOWN') AS provider,
       count(DISTINCT insured_group)       AS insureds,
       sum(our_limit)                      AS our_limit,
       round(100 * sum(our_limit) / sum(sum(our_limit)) OVER (), 1) AS pct_of_book
FROM   risk_exposure
WHERE  uw_year = 2027 AND line_of_business = 'CYBER'
GROUP  BY 1
ORDER  BY our_limit DESC;`, note: 'With PostGIS the first query becomes ST_DWithin on a geography column with a spatial index. The logic is the same.' }
  ]
});
