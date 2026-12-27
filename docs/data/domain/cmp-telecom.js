IA.register({
  track: 'domain',
  slug: 'cmp-telecom',
  title: 'Telecom: India & global peers compared',
  tagline: 'A mobile operator does the same job everywhere. What changes by country is <b>how people pay</b> (monthly bill or recharge), <b>how much</b> (about ₹220 to ₹270 a month in India against roughly USD 59 per postpaid phone line at AT&amp;T), <b>how a customer is identified</b>, <b>the unit of licensing</b> and <b>who regulates</b>. This page puts India beside the US and the EU on the same rows, names the operators and employers, and says what an engineer must relearn when moving between them.',
  tldr: {
    problem: 'An engineer who knows US postpaid family plans, credit checks and CPNI sits in an interview at an Indian operator or a global capability centre and is asked about circles, e-KYC, UPC codes, DLT templates and 28-day packs. Or the reverse. The concepts transfer; the names, limits and defaults do not, and assumptions hard-coded for one market break in the next.',
    model: 'Every market answers the same questions: who licenses and who regulates, what the licence unit is, whether customers pay before or after use, how a person is tied to a SIM, how a number moves between operators, how business messages are controlled, how service is taxed and which privacy law applies. Fill the same table per market and the differences become data, not code.',
    hook: 'India in one line: <b>about 1.3 billion mobile connections, roughly nine in ten prepaid, three private operators and one state operator, 22 licence circles, mandatory KYC on every SIM, and revenue per user about a twentieth of the US level while data use per user is higher than in most countries</b>.',
    facts: [
      { v: '22', l: 'licence service areas (“circles”) in India; spectrum, licences, numbering and most regulatory reports are per circle' },
      { v: '9 (6)', l: 'mobile connections one person may hold across all Indian operators; 6 in the Jammu & Kashmir, Assam and North East circles (DoT enforcement order of 17 August 2026)' },
      { v: '14 Nov 2025', l: 'India’s Digital Personal Data Protection Rules were notified; obligations phase in over 18 months, to about May 2027' }
    ]
  },
  intro: {
    what: 'Read this page as a translation table. If you know one market, find its column and read across. The mechanics are on the sibling pages: <a href="tel-how-telecom-works.html">how a mobile operator works</a>, <a href="tel-bss-oss.html">BSS and OSS</a>, <a href="tel-subscriber-lifecycle.html">subscriber lifecycle and identifiers</a>, <a href="tel-usage-rating-billing.html">usage, rating and billing</a> and <a href="tel-devices-credit-fraud.html">devices, credit, fraud and regulation</a>. The firm-level page is <a href="co-tmobile.html">T-Mobile US in public facts</a>. Indian amounts use <b>lakh</b> (100,000) and <b>crore</b> (10 million); the Indian financial year runs April to March, so “Q2 FY27” is July to September 2026.',
    analogy: { icon: '🎟️', title: 'Season ticket or pay at the gate', text: 'A US carrier mostly sells season tickets: a family signs up after a credit check, gets a bill every month and stays for years. An Indian operator mostly sells tickets at the gate: hundreds of millions of people buy 28 or 84 days of service in advance, and each purchase is a fresh decision. Same stadium, same game; a different box office, and the box office is where most of the software is.' },
    steps: [
      { t: 'Who regulates', d: '<b>India:</b> the Department of Telecommunications (<b>DoT</b>) issues licences, assigns spectrum and enforces; the Telecom Regulatory Authority of India (<b>TRAI</b>) regulates tariffs and quality and makes recommendations; <b>TDSAT</b> is the appeals tribunal. <b>US:</b> the <b>FCC</b> licenses spectrum and writes consumer rules; the FTC, state utility commissions and state attorneys general act around it. <b>EU:</b> a national regulator in each member state under a common code, coordinated by BEREC.' },
      { t: 'Who the operators are', d: '<b>India (TRAI, 31 October 2026):</b> 1,305.99 million mobile connections. Reliance Jio 513.71m (39.3%), Bharti Airtel 496.91m (38.0%), Vodafone Idea (“Vi”) 200.42m (15.3%), state-owned BSNL 94.79m (7.3%). <b>US:</b> Verizon, AT&amp;T and T-Mobile own the nationwide networks; cable companies resell Verizon’s. <b>EU:</b> three or four operators per country, many belonging to Deutsche Telekom, Vodafone, Orange or Telefónica.' },
      { t: 'How people pay', d: 'India is about <b>90% prepaid</b> (press reports of October 2026 put postpaid at roughly 10% of connections). A typical pack gives unlimited calls and a daily data allowance for 28, 56, 84 or 365 days. The US is mostly <b>postpaid</b>: a monthly bill per account with several lines and financed phones. EU markets sit in between and differ by country.' },
      { t: 'What a customer is worth', d: 'Company-reported ARPU for the quarter to 30 September 2026: Airtel ₹271, Jio ₹218.8, Vi ₹198 a month. AT&amp;T’s postpaid phone ARPU for the same quarter was USD 58.90. Data use runs the other way: Jio reported 44.2 GB per customer per month, Airtel 36.5 GB. TRAI’s figure for the whole industry in FY2025-26 was ₹8.02 of revenue per GB.' },
      { t: 'How a person is tied to a SIM', d: 'In India no SIM is activated without <b>KYC</b>: Aadhaar-based e-KYC or digital KYC with documents and a live photograph, at a registered point of sale. One person may hold 9 connections in total (6 in some circles). The US has no national SIM registration; postpaid involves a credit check, prepaid can be bought with little identification. EU rules are national: some countries require ID for prepaid, some do not.' },
      { t: 'What is the same', d: 'IMSI, ICCID, MSISDN and IMEI; 3GPP network functions; online charging for prepaid and bill runs for postpaid; number portability; lawful interception duties; the TM Forum vocabulary. An engineer moves between markets with the concepts intact and the reference data replaced.' }
    ],
    widget: 'cmp-telecom-intro',
    terms: [
      ['Circle / LSA', 'Licence service area. India is divided into 22. An operator holds an authorisation and spectrum per circle, and a mobile number belongs to a circle.'],
      ['AGR', 'Adjusted gross revenue: the revenue base on which Indian operators pay licence fee and spectrum usage charges. Its definition was litigated for years; the Supreme Court sided with the government in October 2019.'],
      ['Recharge / pack', 'A prepaid purchase that grants benefits (calls, data, SMS) for a validity period. When validity ends, outgoing service stops until the next recharge.'],
      ['UPC', 'Unique porting code. The code an Indian subscriber requests by SMS and gives to the new operator to move a number.'],
      ['DLT', 'Distributed ledger technology platform. In India every business sender, sender ID (“header”) and message template must be registered on the operators’ DLT platforms under TRAI’s commercial communications rules.'],
      ['VLR / active subscribers', 'Connections seen on the network (visitor location register) on the peak day of a month. TRAI publishes this beside the total, because many prepaid SIMs are idle.'],
      ['10DLC', 'Ten-digit long code. The US industry scheme under which businesses register a brand and a campaign before sending application-to-person SMS from ordinary numbers.'],
      ['CPNI', 'Customer proprietary network information: US legal term for what a carrier knows from providing service (who you called, when, your plan). Protected by section 222 of the Communications Act.']
    ]
  },
  visual: {
    title: 'Market switcher, and why the economics differ',
    caption: 'Pick two markets and read the same ten rows side by side. Below it, the revenue-per-GB comparison uses company-reported ARPU and data use for the quarter to 30 September 2026; the US data-use figure is your assumption on the slider, because no comparable per-user figure was found for this page. The exchange rate is illustrative.'
  },
  gotchas: [
    { trap: 'Comparing ARPU across markets as if it were one metric', why: 'Airtel’s ₹271 is per mobile customer. AT&amp;T’s USD 58.90 is per postpaid <b>phone line</b>. T-Mobile’s USD 155.73 is per postpaid <b>account</b> with several lines. Vi publishes ₹198 excluding machine-to-machine SIMs and ₹178 including them. Jio’s figure is blended across its mobile and home connections.', fix: 'Name the unit, the customer base and the period every time. Convert currency only with a dated rate, and say it is approximate.' },
    { trap: 'Treating a 28-day pack as a month', why: '365 / 28 = 13.04. A customer on 28-day packs recharges 13 times a year (a 14th falls in the last day). A system that books 12 “monthly” cycles understates revenue by about 8% and gets every expiry date wrong. TRAI has required operators since 2022 to offer at least one plan with 30-day validity and one renewable on the same date each month.', fix: 'Store validity as a number of days (or an explicit calendar-month rule) on the product, compute expiry from the activation timestamp, and never infer it from the word “monthly”.' },
    { trap: 'Hard-coding the SIM limit or the porting lock', why: 'Nine connections per person nationally and six in the Jammu & Kashmir, Assam and North East circles; no porting code for seven days after a SIM swap or replacement (TRAI rule in force since 1 July 2024). Both are regulator decisions that have changed before and are enforced by the operator’s own systems.', fix: 'Keep limits in a rule table keyed by market, circle and effective date. The Java tab shows the shape.' },
    { trap: 'Quoting TRAI and company subscriber counts as the same thing', why: 'TRAI counted 513.71 million Jio mobile connections at 31 October 2026. Jio reported 542.4 million subscribers at 30 September 2026, a count that includes fixed and other services. TRAI also publishes active (VLR) connections: 1,217.30 million of 1,305.99 million in October 2026.', fix: 'Say whose number it is. For market share use TRAI; for a company’s own story use its results; never mix them in one ratio.' },
    { trap: 'Assuming India’s data-protection law is fully in force', why: 'The Digital Personal Data Protection Act was passed in August 2023. The Rules were notified on 14 November 2025 with phased commencement over 18 months; the Data Protection Board provisions came first, most duties on companies come last (about May 2027). Extracts disagree on some intermediate dates.', fix: 'Say “in force in phases” and check the gazette for the provision you rely on. In a system, give each obligation an effective date.' },
    { trap: 'Assuming a US-style price shown before tax', why: 'An Indian prepaid price is the amount the customer pays, with 18% GST inside it. An EU consumer price includes VAT. A US plan price usually has federal, state and local charges added on the bill, and those vary by address.', fix: 'Store on each price whether it is tax-inclusive, and compute the tax component by market: back it out in India and the EU, add it in the US. The third code tab shows both.' },
    { trap: 'Figures on this page go stale', why: 'TRAI publishes subscriber data every month, about five to six weeks in arrears; operators report quarterly; tariffs change without notice (the last general increase was July 2024, and brokers in December 2026 expected another within months); rules arrive by gazette notification.', fix: 'Refresh from the TRAI press releases page, each operator’s quarterly report and the DoT “Acts and Rules” page before quoting. Date every number you say aloud.' }
  ],
  scenarios: [
    { title: 'An onboarding flow built for the US activates SIMs before identity is verified', symptom: 'A product team reuses a US prepaid activation journey for an Indian launch: pick a plan, pay, the SIM goes live, details are collected later. Compliance stops the release.', cause: 'In India the order is fixed by licence conditions: identity is verified (Aadhaar e-KYC or digital KYC with a live photograph, at a registered point of sale), the per-person connection limit is checked across the operator’s base, and only then is the SIM activated. There is no credit check for prepaid, and no anonymous SIM.', fix: 'Make the activation state machine market-driven: a list of gates (KYC, connection-limit check, credit check, payment) per market and pay type, each with its own outcome and audit record. The US postpaid path has a credit gate; the Indian path has a KYC gate; neither is a special case in code.' },
    { title: 'A national report double counts and a tariff lookup fails after a port', symptom: 'A revenue report sums subscribers by plan and the total exceeds the base. Separately, customers who ported in from another state are charged the wrong pack price.', diagnose: 'Look at the keys. The plan table is keyed by plan code only; the subscriber table has no circle column; circle is being inferred from the first digits of the number.', cause: 'In India a plan, a price, a number series and a licence all belong to a <b>circle</b>. The same plan code can have a different price in another circle, and after a port a number’s prefix no longer says which operator or circle serves it.', fix: 'Carry <code>circle</code> as an explicit attribute of the subscription and as part of the key of tariff, inventory and regulatory tables. Take the serving circle from the subscription record, never from the number.', fixCode: `-- every regulatory and tariff table is per circle
alter table tariff_price add primary key (plan_code, circle, valid_from);
select circle, count(*) as subs
from   subscription
where  status = 'ACTIVE'
group  by circle;        -- 22 rows, and they sum to the national total`, lang: 'sql' },
    { title: 'One-time passwords stop arriving after go-live in India', symptom: 'A bank’s login codes sent by SMS work in testing with one operator and are dropped in production on others. Delivery reports say “template mismatch” or nothing at all.', cause: 'Under TRAI’s commercial communications regulations the sending business, its header and the exact message template must be registered on the DLT platforms; operators scrub each message against the registered template and block what does not match. A changed word or an extra variable is enough. The US analogue is unregistered 10DLC traffic, which carriers block or surcharge.', fix: 'Treat templates as versioned, registered artefacts with an approval status per market. Send only by template ID plus variables, validate against the registered pattern before submitting, and alert on rejection codes by operator.' },
    { title: 'A balance expires one day early', symptom: 'Customers complain that a pack bought at 9 pm on the 1st stopped at midnight on the 28th instead of 9 pm, or the reverse. Support cannot explain it.', cause: 'Validity was computed as whole calendar days in the server’s time zone instead of from the recharge timestamp in Indian Standard Time, and stacked recharges were not queued behind the active one.', fix: 'Define expiry on the product (“28 × 24 hours from activation” or “until 23:59:59 IST on day 28”), store instants with a zone, queue a second recharge to start when the first ends, and test the boundary. See <a href="tel-usage-rating-billing.html">usage, rating and billing</a> for online charging.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'TRAI’s mobile subscriber counts at 31 October 2026 (millions): Jio 513.71, Airtel 496.91, Vi 200.42, BSNL 94.79; total 1,305.99. What are the four market shares to two decimals, and how many millions are left for everyone else?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    public static void main(String[] a) {
        // TRAI, wireless (mobile) subscribers at 31 October 2026, millions
        Map<String, String> subs = new LinkedHashMap<>();
        subs.put("Jio", "513.71");
        subs.put("Airtel", "496.91");
        subs.put("Vi", "200.42");
        subs.put("BSNL", "94.79");
        BigDecimal total = new BigDecimal("1305.99");

        StringBuilder out = new StringBuilder();
        BigDecimal named = BigDecimal.ZERO;
        for (var e : subs.entrySet()) {
            BigDecimal v = new BigDecimal(e.getValue());
            named = named.add(v);
            out.append(v.multiply(BigDecimal.valueOf(100)).divide(total, 2, RoundingMode.HALF_UP)).append(' ');
        }
        System.out.println(out.toString().trim() + " | " + total.subtract(named));
    }
}`, options: ['39.33 38.05 15.35 7.26 | 0.16', '39.34 38.05 15.35 7.26 | 0.00', '39.33 38.05 15.35 7.26 | 0.00', '51.37 49.69 20.04 9.48 | 0.16'], answer: 0, run: true, expect: '39.33 38.05 15.35 7.26 | 0.16', explain: 'Jio 513.71 / 1,305.99 = <b>39.33%</b>, Airtel <b>38.05%</b>, Vi <b>15.35%</b>, BSNL <b>7.26%</b>. The four add to 1,305.83, leaving <b>0.16 million</b>: MTNL and rounding. Some press reports printed 39.34% for Jio, which comes from unrounded TRAI figures. A one-hundredth difference between two sources is rounding, not an error.' },
    { kind: 'predict', q: 'Company-reported for the quarter to 30 September 2026: Jio ARPU ₹218.8 with 44.2 GB per customer per month; Airtel ₹271 with 36.5 GB. AT&amp;T postpaid phone ARPU USD 58.90. At an <b>illustrative</b> ₹88 per dollar: revenue per GB for Jio and Airtel, AT&amp;T’s ARPU in rupees, and its multiple of Airtel’s ARPU?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    record Op(String name, String arpuInr, String gbPerMonth) {}

    public static void main(String[] a) {
        // Company-reported, quarter ended 30 September 2026 (Q2 FY27)
        Op[] ops = { new Op("Jio", "218.8", "44.2"), new Op("Airtel", "271", "36.5") };
        StringBuilder out = new StringBuilder();
        for (Op o : ops)
            out.append(new BigDecimal(o.arpuInr())
                    .divide(new BigDecimal(o.gbPerMonth()), 2, RoundingMode.HALF_UP)).append(' ');

        // AT&T postpaid phone ARPU, Q3 2026, converted at an ILLUSTRATIVE 88 rupees per dollar
        BigDecimal attInr = new BigDecimal("58.90").multiply(new BigDecimal("88"));
        BigDecimal multiple = attInr.divide(new BigDecimal("271"), 1, RoundingMode.HALF_UP);

        System.out.println(out.toString().trim() + " " + attInr.setScale(0, RoundingMode.HALF_UP) + " " + multiple);
    }
}`, options: ['4.95 7.42 5183 19.1', '0.20 0.13 5183 19.1', '4.95 7.42 67 0.2', '4.95 7.42 5183 23.7'], answer: 0, run: true, expect: '4.95 7.42 5183 19.1', explain: 'Jio 218.8 / 44.2 = <b>₹4.95 per GB</b>; Airtel 271 / 36.5 = <b>₹7.42</b>. AT&amp;T 58.90 × 88 = <b>₹5,183</b>, about <b>19 times</b> Airtel’s ARPU. These are blended revenue per GB (voice and everything else included), and the units differ (customer against phone line), so the result is an order of magnitude, not a precise ratio. It still explains the engineering: an Indian operator must run each subscriber for a few dollars a month.' },
    { kind: 'predict', q: 'A prepaid pack costs ₹299 for 28 days. The printed price includes 18% GST. What are the price before tax, the GST, the number of recharges needed to stay connected for 365 days, and the yearly spend?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // A prepaid pack: price printed on the pack includes 18% GST; validity 28 days
        BigDecimal mrp = new BigDecimal("299");
        int validityDays = 28;

        BigDecimal base = mrp.divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
        BigDecimal gst = mrp.subtract(base);
        int rechargesPerYear = (int) Math.ceil(365.0 / validityDays);
        BigDecimal yearly = mrp.multiply(BigDecimal.valueOf(rechargesPerYear));

        System.out.println(base + " " + gst + " " + rechargesPerYear + " " + yearly);
    }
}`, options: ['253.39 45.61 14 4186', '245.18 53.82 12 3588', '253.39 45.61 13 3887', '299.00 53.82 14 4186'], answer: 0, run: true, expect: '253.39 45.61 14 4186', explain: 'Tax-inclusive: 299 / 1.18 = <b>₹253.39</b>, so GST is <b>₹45.61</b> (not 18% of 299, which would be 53.82). Thirteen recharges cover 364 days; the 365th day needs a <b>14th</b>, so the customer pays ₹4,186 in that year. Over many years the average is 13.04 recharges, ₹3,898. Twelve “monthly” payments would be ₹3,588: the 28-day cycle is worth about 8% more revenue.' },
    { kind: 'concept', q: 'Who does what in Indian telecom regulation?', options: ['TRAI issues licences and auctions spectrum; DoT sets tariffs', 'DoT licenses, assigns spectrum and enforces; TRAI regulates tariffs and quality and recommends; TDSAT hears disputes', 'TDSAT sets tariffs; TRAI hears appeals', 'The Reserve Bank of India regulates recharges'], answer: 1, explain: 'The Department of Telecommunications is part of the Ministry of Communications and is the licensor. TRAI is the independent regulator for tariffs, interconnection and quality of service and advises the government on licensing and spectrum pricing. The Telecom Disputes Settlement and Appellate Tribunal hears disputes and appeals.' },
    { kind: 'concept', q: 'A subscriber in India had the SIM replaced yesterday and today asks to port the number to another operator. What happens?', options: ['The port completes in two hours', 'The porting code is refused: none is issued within seven days of a SIM swap or replacement', 'The port needs a credit check', 'Porting is not allowed in India'], answer: 1, explain: 'TRAI’s amendment to the portability regulations, in force since 1 July 2024, blocks the unique porting code for seven days after a SIM swap or replacement. It targets fraud where a criminal takes over a number by SIM swap and ports it away. The US addressed the same fraud with FCC rules on SIM changes and port-outs adopted in 2023.' },
    { kind: 'concept', q: 'What is the nearest US equivalent of India’s DLT registration for business SMS?', options: ['STIR/SHAKEN', '10DLC brand and campaign registration', 'CPNI', 'E911'], answer: 1, explain: 'Both make a business identify itself and declare what it will send before operators carry its messages. India’s scheme is set by TRAI regulation and checks each message against a registered template; the US scheme is run by the carriers through an industry registry and works at campaign level. STIR/SHAKEN is the US framework for authenticating caller ID on <b>voice</b> calls.' },
    { kind: 'scenario', q: 'You are designing a subscriber table for an operator that works in the US and India. Which column would a US-only design most likely lack?', options: ['MSISDN', 'IMSI', 'Licence circle of the subscription, and the KYC reference', 'Plan code'], answer: 2, explain: 'Identifiers are global. What is specific is that India needs the circle on every subscription (pricing, numbering, licence fee and reports depend on it) and a pointer to the KYC record (the regulator can ask for it). A US design instead carries credit class and service address for tax and E911.' },
    { kind: 'concept', q: 'Which statement about Vodafone Idea is correct as of the 2026 public record?', options: ['It is a wholly owned subsidiary of Vodafone Group', 'The Government of India is its largest shareholder with about 49%, after dues were converted to equity in 2023 and 2025', 'It merged into BSNL', 'It has no 5G spectrum'], answer: 1, explain: 'The government converted interest on deferred dues into equity in 2023 and a further ₹36,950 crore of spectrum dues in April 2025, taking its stake to 48.99%. Going above 50% would make the company a public sector undertaking, which the government has said it does not want. Later relief (reported in 2026) dealt with the timing and size of AGR payments, not more equity.' }
  ],
  interview: [
    { q: 'Compare the Indian and US mobile markets in two minutes.', a: '<ul><li><b>Structure:</b> both have three large private networks. India adds a state operator (BSNL); the US adds cable MVNOs (Comcast 10.55 million lines, Charter 13.5 million at 30 September 2026) on Verizon’s network.</li><li><b>Payment:</b> India about 90% prepaid, recharged for 28 to 365 days; US mostly postpaid family accounts with financed phones.</li><li><b>Money:</b> ARPU ₹200 to ₹270 a month in India; about USD 59 per postpaid phone line at AT&amp;T. Data use per user is as high or higher in India (Jio 44.2 GB a month).</li><li><b>Identity:</b> mandatory KYC and a cap on connections per person in India; no SIM registration in the US, but credit checks for postpaid.</li><li><b>Licensing:</b> 22 circles in India, each with its own spectrum and reporting; nationwide service on area-based spectrum licences in the US.</li><li><b>Regulation:</b> DoT, TRAI and TDSAT against the FCC, FTC and the states.</li></ul>', fu: 'Which of these differences changes the data model, and which only changes reference data?', lvl: 'core' },
    { q: 'Why is Indian ARPU so low, and how do operators still make money?', a: '<p>Low prices came from a price war after Jio launched in 2016 with free voice and very cheap data; operators consolidated from more than ten to four. Prices have risen since (general increases in late 2019, late 2021 and July 2024), and Airtel’s ARPU reached ₹271 in the quarter to September 2026.</p><p>They make it work with scale and cost: several hundred million subscribers each; shared passive infrastructure (tower companies such as Indus Towers, with 267,611 towers at 30 June 2026); spectrum bought per circle; prepaid, so no bad debt and no bills to print; self-care apps and UPI payments instead of stores and call centres; low device subsidy because customers buy phones separately. TRAI put industry revenue at ₹8.02 per GB in FY2025-26.</p>', fu: 'What does that cost pressure imply for how a charging system must be built?', lvl: 'core' },
    { q: 'What are circles, and why does an engineer care?', a: '<p>India is divided into 22 licence service areas, grouped as metro, A, B and C by market size. An operator’s authorisation, spectrum holdings, numbering, interconnection and many filings are per circle. Spectrum is auctioned per circle, so an operator can have different bands and amounts in each.</p><p>For systems: circle is a dimension on subscriptions, tariffs, number series, SIM inventory, tax and regulatory reports. Licence fee is computed on adjusted gross revenue per circle. Moving a number to another circle is a port. A table without a circle column will be wrong the first time prices or rules differ between states.</p>', fu: 'How is a home circle different from the location of the subscriber right now?', lvl: 'core' },
    { q: 'Explain AGR and why it nearly broke an operator.', a: '<p>Operators pay the government a <b>licence fee</b> (8% of adjusted gross revenue, which includes the levy that funds universal service) and <b>spectrum usage charges</b> as a share of the same base. The dispute was over the base: operators said only telecom revenue; the Department of Telecommunications said almost all revenue. In October 2019 the Supreme Court upheld the government’s definition, creating back dues with interest and penalties of many billions of dollars, most heavily for Vodafone Idea and Airtel.</p><p>The government responded with a 2021 relief package (a moratorium, a narrower definition for the future, and no spectrum usage charge on spectrum bought in later auctions) and by converting part of Vodafone Idea’s dues into shares. Rates and relief terms are policy decisions; check the current ones before quoting.</p><p>For an engineer: revenue classification is not an accounting afterthought. Each revenue line needs an attribute saying whether it counts toward the levy base, per circle, per period, with history.</p>', fu: 'How would you make a change in the AGR definition applicable only from a given date?', lvl: 'deep' },
    { q: 'How does KYC for a SIM work in India, and what is the US equivalent?', a: '<p><b>India:</b> the subscriber is identified before activation, either by Aadhaar-based e-KYC (biometric or one-time-password authentication against the national identity system, with consent) or by digital KYC (documents captured with a live photograph by a registered point-of-sale agent). Paper forms were phased out. Points of sale must themselves be registered with the operator. The operator checks the person’s total connections against the limit (9, or 6 in three circles). The Sanchar Saathi portal lets a citizen see the connections in their name and block a lost handset by IMEI through the central equipment identity register.</p><p><b>US:</b> no SIM registration law. Postpaid requires identity and a credit check because the carrier is extending credit; prepaid can be anonymous. Protection against account takeover comes from FCC rules on customer authentication, SIM changes and port-outs, not from a national identity link.</p><p>See <a href="sanc-kyc-aml.html">KYC and AML</a> for the banking version of the same idea.</p>', fu: 'What personal data would you keep, and for how long, after a SIM is disconnected?', lvl: 'deep' },
    { q: 'Walk me through number portability in India and in the US.', a: '<p><b>India:</b> the subscriber sends an SMS (PORT and the number) to 1900 and receives a <b>unique porting code</b>, gives it with fresh KYC to the new operator, and the number moves in about three working days within a circle and five across circles (TRAI’s process since 2019). No code is issued within seven days of a SIM swap or replacement (since 1 July 2024). TRAI counted 16.43 million porting requests in October 2026 alone.</p><p><b>US:</b> the new carrier submits a port request with the account number and a port-out PIN; a neutral administrator updates the number portability database; mobile ports usually complete within hours. A transfer PIN and FCC rules guard against port-out fraud.</p><p>Either way the systems lesson is the same: the number prefix stops identifying the operator, so routing and rating must query the portability database.</p>', lvl: 'core' },
    { q: 'How are business messages and spam controlled in each market?', a: '<ul><li><b>India:</b> TRAI’s Telecom Commercial Communications Customer Preference Regulations, 2018. Businesses (“principal entities”), their headers and their content templates are registered on operator-run DLT platforms; consent and do-not-disturb preferences are recorded; each message is scrubbed against its template; telemarketers are registered. Customers set preferences through the DND service (1909).</li><li><b>US:</b> the Telephone Consumer Protection Act requires consent; the carriers’ 10DLC scheme registers brands and campaigns for application-to-person SMS; STIR/SHAKEN signs caller ID on voice calls; providers file robocall mitigation plans with the FCC.</li><li><b>EU:</b> consent rules under the ePrivacy Directive as implemented nationally; no common registration scheme.</li></ul>', fu: 'How would you design a notification service so that a template change cannot reach production unregistered?', lvl: 'deep' },
    { q: 'Which laws govern customer data in each market?', a: '<ul><li><b>US:</b> section 222 of the Communications Act and the FCC’s CPNI rules for carriers; breach-notification rules; state privacy laws; no general federal privacy law.</li><li><b>EU:</b> GDPR for personal data in general, plus the ePrivacy Directive for traffic and location data and confidentiality of communications.</li><li><b>India:</b> the Digital Personal Data Protection Act, 2023 with the 2025 Rules (notified 14 November 2025, phased to about May 2027): consent-based processing with notice, duties on “data fiduciaries”, breach reporting to the Data Protection Board. Telecom-specific duties also come from licence conditions and the Telecommunications Act, 2023.</li></ul><p><b>Lawful interception</b> exists everywhere at the level of principle: operators must be able to intercept on a lawful order, with authorisation, logging and review set by national law (in India under the Telecommunications Act and its 2024 interception rules; in the US under CALEA and court orders). Never discuss how any real operator implements it.</p>', lvl: 'deep' },
    { q: 'Name the peers and one thing that distinguishes each.', a: '<ul><li><b>Verizon (US):</b> the largest US base of postpaid phones; 406 thousand postpaid phone net additions and 0.94% phone churn in Q3 2026; wholesale host to the cable MVNOs.</li><li><b>AT&amp;T (US):</b> 75.28 million postpaid phone lines, 0.92% churn, ARPU USD 58.90 in Q3 2026; the largest US fibre builder; closed a USD 23bn spectrum purchase from EchoStar in July 2026.</li><li><b>EchoStar / Boost Mobile (US):</b> the would-be fourth network from the Sprint remedy; after selling spectrum to AT&amp;T (closed) and agreeing a sale to SpaceX (approved by the FCC; closing not confirmed in the sources used), Boost runs mainly on AT&amp;T’s network.</li><li><b>Deutsche Telekom (Germany):</b> parent of T-Mobile US, which is the larger part of the group by revenue.</li><li><b>Vodafone (UK):</b> shrinking to fewer markets; merged its UK business with Three in 2025; co-promoter of Vi.</li><li><b>Orange (France):</b> France, Spain (MasOrange) and a large Africa and Middle East business.</li><li><b>Telefónica (Spain):</b> Spain, Germany and Brazil, while leaving smaller Latin American markets.</li><li><b>China Mobile:</b> the world’s largest operator by subscribers, state-owned, about a billion mobile customers.</li><li><b>Reliance Jio:</b> built 4G-only in 2016 and standalone 5G from 2022; says it uses an in-house 5G stack; parent Jio Platforms listed on 28 October 2026.</li><li><b>Bharti Airtel:</b> highest ARPU in India; also operates in 14 African countries.</li><li><b>BSNL:</b> state-owned; launched 4G in 2025 on a domestically developed stack (C-DoT, Tejas Networks, TCS).</li></ul>', lvl: 'core' },
    { q: 'What is the state of 5G, fixed wireless and satellite in India?', a: '<p><b>5G</b> launched in October 2022. Jio built a standalone network from the start and reported 300 million 5G users at 30 September 2026. Airtel started non-standalone (5G radio on a 4G core) and has said its network is standalone-ready, with fixed wireless already on standalone and mobile users moving in phases; it reported more than 200 million 5G users. Vi began 5G in 2025. <b>Fixed wireless:</b> TRAI counted 13.72 million 5G fixed-wireless connections in October 2026; Jio reported 15.1 million AirFiber homes on its own, wider definition. <b>Satellite:</b> Eutelsat OneWeb, Jio-SES and Starlink hold licences (Starlink’s came in June 2025, with space-regulator approval in July 2025); as of the reports seen for this page, Starlink had not begun commercial service and spectrum terms were pending. Check current status.</p>', lvl: 'core' },
    { q: 'Where could someone with US telecom experience work in India, and what must they relearn?', a: '<p><b>Employers at public level:</b> the operators (Jio, Airtel, Vi, BSNL); network and software vendors with large Indian engineering centres (Ericsson, Nokia, Samsung, Amdocs, Netcracker, Oracle Communications, Mavenir, and Indian firms Subex and Tejas Networks); the IT services companies with telecom practices (TCS, Infosys, Tech Mahindra, Wipro, HCLTech); tower companies; and the capability centres that global operators run in India, which build for the home market from Indian cities.</p><p><b>Relearn:</b></p><ul><li>Prepaid real-time charging at very large scale instead of postpaid bill runs: balance, validity, pack stacking, idempotent recharge.</li><li>KYC as the first gate, with the connection limit and point-of-sale registration.</li><li>Circle as a dimension in every table and report.</li><li>GST-inclusive pricing; UPI and wallet payments instead of cards on file.</li><li>Regulators’ data: monthly TRAI subscriber filings per circle, quality-of-service reports, DLT.</li><li>Vocabulary: recharge, validity, UPC, header, template, lakh and crore, April-to-March year.</li></ul><p>A capability centre is the reverse case: Indian engineers who must learn US postpaid, credit, CPNI, E911 and state taxes.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026. The full documents could not be opened from the environment this page was written in, so no number was read in its original table. Treat every number as a pointer and confirm it in the linked source. Points that could not be confirmed are worded without numbers or marked “check”: the exact prepaid share (inferred from a press statement that postpaid is about 10%), US data use per user (not found, so the widget asks you to assume it), the current status of Starlink in India and of EchoStar’s SpaceX sale, intermediate DPDP commencement dates, the licence-fee percentage (long-standing 8%, not re-verified) and the date of the interception rules (2024, from memory of the gazette, not re-verified). The rupee-dollar rate of 88 is illustrative, not a quoted rate.</p><ul><li><a href="https://www.trai.gov.in/sites/default/files/2026-12/PR_No166of2026_0.pdf" target="_blank" rel="noopener">TRAI press release 166 of 2026: telecom subscription data at 31 October 2026</a>, with <a href="https://telecomlead.com/broadband/airtel-beats-jio-in-mobile-subscriber-additions-in-october-2026-indias-5g-fwa-base-hits-13-72-million-128940" target="_blank" rel="noopener">TelecomLead</a> and <a href="https://businessupturn.com/sectors/telecom/trai-october-data-mobile-base-rises-5-99-million-to-1-305-99-million-as-airtel-adds-2-62-million-users-and-jio-2-57-million/" target="_blank" rel="noopener">Business Upturn</a> coverage: operator counts, shares, active connections, porting requests, 5G fixed wireless.</li><li><a href="https://trai.gov.in/sites/default/files/2026-10/YIR_05102026_0.pdf" target="_blank" rel="noopener">TRAI yearly performance indicators 2025-26</a> and <a href="https://telecomtalk.info/revenue-per-gb-data-drops-fy26-trai/1012551/" target="_blank" rel="noopener">TelecomTalk summary</a>: industry ARPU, data use and revenue per GB for FY2025-26; <a href="https://www.businesstoday.in/industry/top-story/story/telecom-arpu-rises-but-prepaid-users-generate-more-revenue-than-postpaid-customers-561119-2026-10-13" target="_blank" rel="noopener">Business Today (13 October 2026)</a> on the postpaid share.</li><li>Operator results for the quarter to 30 September 2026: <a href="https://www.freepressjournal.in/business/jio-platforms-reports-137-pat-surge-to-8387-crore-in-q2-fy27-crosses-300-million-5g-users" target="_blank" rel="noopener">Jio Platforms (Free Press Journal)</a>, <a href="https://telecomtalk.info/airtel-mobile-arpu-rises-rs271-postpaid-record/1013635/" target="_blank" rel="noopener">Bharti Airtel (TelecomTalk)</a>, <a href="https://www.communicationstoday.co.in/highlights-vodafone-idea-earnings-call-q2-2027/" target="_blank" rel="noopener">Vodafone Idea (Communications Today)</a>, and the <a href="https://telecomtalk.info/airtel-reliance-jio-vodafone-idea-arpu-q2fy27/1013941/" target="_blank" rel="noopener">TelecomTalk ARPU comparison</a>.</li><li><a href="https://inc42.com/buzz/jio-platforms-lists-at-21-36-premium-after-indias-largest-ipo/" target="_blank" rel="noopener">Inc42 on the Jio Platforms listing (28 October 2026)</a>.</li><li><a href="https://www.developingtelecoms.com/telecom-business/operator-news/18260-vodafone-idea-gets-new-lifeline-as-govt-increases-stake-to-48-99.html" target="_blank" rel="noopener">Developing Telecoms on the government’s 48.99% stake in Vodafone Idea (2025)</a>; <a href="https://www.businesstoday.in/latest/corporate/story/rs23649-crore-relief-dot-trims-vodafone-ideas-agr-dues-allows-staggered-payment-till-fy41-528338-2026-04-30" target="_blank" rel="noopener">Business Today on AGR relief (30 April 2026)</a>.</li><li><a href="https://www.dot.gov.in/static/uploads/2026/08/a33efb38510135ff0b94df7c3530b9af.pdf" target="_blank" rel="noopener">DoT order of 17 August 2026 on the limit of mobile connections</a> and <a href="https://www.business-standard.com/india-news/govt-limits-sim-cards-to-nine-per-person-here-s-what-the-rules-say-126082000526_1.html" target="_blank" rel="noopener">Business Standard’s explanation</a>.</li><li><a href="https://trai.gov.in/sites/default/files/Regulation_14032024_0.pdf" target="_blank" rel="noopener">TRAI mobile number portability amendment (14 March 2024)</a>: seven-day rule after SIM swap.</li><li><a href="https://dot.gov.in/act-rules-content/3296" target="_blank" rel="noopener">DoT list of rules under the Telecommunications Act, 2023</a> and <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2050737" target="_blank" rel="noopener">Press Information Bureau on the Digital Bharat Nidhi rules (August 2024)</a>.</li><li><a href="https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf" target="_blank" rel="noopener">Press Information Bureau note on the DPDP Rules, 2025</a>.</li><li><a href="https://industowers.com/" target="_blank" rel="noopener">Indus Towers (tower count at 30 June 2026)</a>; <a href="https://www.rcrwireless.com/20240916/featured/american-tower-closes-sale-indian-operations-brookfield" target="_blank" rel="noopener">RCR Wireless on American Tower’s India exit (September 2024)</a>.</li><li><a href="https://www.deccanchronicle.com/amp/nation/starlink-ready-for-early-2027-india-rollout-awaits-spectrum-and-security-clearances-1993985" target="_blank" rel="noopener">Deccan Chronicle on Starlink’s India status (2026)</a>; <a href="https://telecomtalk.info/airtel-says-5g-network-is-fully-sa-ready-fwa-already-runs-on-standalone-5g/1007589/" target="_blank" rel="noopener">TelecomTalk on Airtel standalone 5G</a>; <a href="https://www.businesstoday.in/technology/story/mobile-recharge-bills-may-rise-15-by-april-2027-how-much-more-will-jio-airtel-vi-users-pay-572022-2026-12-08" target="_blank" rel="noopener">Business Today on tariffs (8 December 2026)</a>.</li><li>US, Q3 2026: <a href="https://verizon.com/about/news/verizon-delivers-another-record-breaking-quarter" target="_blank" rel="noopener">Verizon</a>, <a href="https://www.benton.org/headlines/att-delivers-strong-third-quarter-2026-results" target="_blank" rel="noopener">AT&amp;T (Benton summary)</a> and <a href="https://www.stocktitan.net/articles/att-q3-2026-earnings-phone-bills-internet-prices" target="_blank" rel="noopener">Stock Titan on AT&amp;T ARPU</a>, <a href="https://www.t-mobile.com/news/business/t-mobile-q3-2026-earnings" target="_blank" rel="noopener">T-Mobile</a>, <a href="https://lightreading.com/cable-technology/comcast-drops-more-broadband-subs-as-restructuring-and-layoffs-loom" target="_blank" rel="noopener">Comcast (Light Reading)</a>, <a href="https://telecomlead.com/broadband/charter-q3-2026-capex-falls-11-2-to-3-2-billion-broadband-subscribers-drop-to-34-3-million-spectrum-mobile-reaches-13-5-million-128591" target="_blank" rel="noopener">Charter (TelecomLead)</a>.</li><li><a href="https://www.lightreading.com/5g/echostar-closes-at-t-spectrum-deal-but-wrinkles-remain" target="_blank" rel="noopener">Light Reading on EchoStar, AT&amp;T and SpaceX (2026)</a>.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Market rules as data, keyed by market and date (Java)', lang: 'java', code: `import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

enum Market { US, IN, EU_DE }
enum Gate { KYC, CONNECTION_LIMIT, CREDIT_CHECK, PAYMENT }

/** One row per rule per market (and circle, where the rule differs by circle), with history. */
record Rule(Market market, Optional<String> circle, String key, String value,
            LocalDate effectiveFrom, String source) {}

final class RuleBook {
    private final List<Rule> rules;
    RuleBook(List<Rule> rules) { this.rules = rules; }

    /** Most specific (circle before national), then most recent rule in force on the date. */
    String get(Market m, String circle, String key, LocalDate on) {
        return rules.stream()
                .filter(r -> r.market() == m && r.key().equals(key) && !r.effectiveFrom().isAfter(on))
                .filter(r -> r.circle().isEmpty() || r.circle().get().equals(circle))
                .max(Comparator.comparing((Rule r) -> r.circle().isPresent())
                        .thenComparing(Rule::effectiveFrom))
                .map(Rule::value)
                .orElseThrow(() -> new IllegalStateException("no rule " + key + " for " + m));
    }
}

sealed interface ActivationPolicy permits UsPostpaid, IndiaPrepaid {
    List<Gate> gates();
}
record UsPostpaid() implements ActivationPolicy {
    public List<Gate> gates() { return List.of(Gate.CREDIT_CHECK, Gate.PAYMENT); }
}
record IndiaPrepaid() implements ActivationPolicy {
    public List<Gate> gates() { return List.of(Gate.KYC, Gate.CONNECTION_LIMIT, Gate.PAYMENT); }
}

// Sample rows (India, as on this page):
//  (IN, empty,      "max_connections_per_person",  "9", 2026-08-24, "DoT order 17 Aug 2026 (limit itself is older)")
//  (IN, "ASSAM",    "max_connections_per_person",  "6", 2026-08-24, "same order: J&K, Assam, North East")
//  (IN, empty,      "port_lock_days_after_sim_swap","7", 2024-07-01, "TRAI MNP amendment")
//  (US, empty,      "max_connections_per_person",  "none", 1900-01-01, "no national limit")`, note: 'The limit of 9 existed before the 2026 order; the sample uses the enforcement date only because a rule row needs one. In a real table you would load the full history.' },
    { title: 'Circle as a dimension, and the connection-limit check (SQL)', lang: 'sql', code: `create table subscription (
  subscription_id bigint primary key,
  market          text not null,             -- 'IN', 'US'
  circle          text,                      -- licence service area; required when market = 'IN'
  msisdn          text not null,             -- E.164 without '+': 91XXXXXXXXXX or 1XXXXXXXXXX
  pay_type        text not null check (pay_type in ('PREPAID','POSTPAID')),
  person_ref      text,                      -- pointer to the verified identity (KYC record), not the ID number itself
  kyc_ref         text,                      -- required before activation in IN
  credit_class    text,                      -- used for US postpaid
  status          text not null,
  activated_at    timestamptz,
  check (market <> 'IN' or (circle is not null and kyc_ref is not null))
);

create table connection_limit (
  market text, circle text, max_connections int not null, effective_from date not null,
  primary key (market, circle, effective_from)
);
insert into connection_limit values
 ('IN','*',9,'2026-08-24'), ('IN','JK',6,'2026-08-24'), ('IN','ASSAM',6,'2026-08-24'), ('IN','NE',6,'2026-08-24');

-- people above the limit. The stricter circle limit applies if any of their connections is in such a circle.
with held as (
  select person_ref, count(*) as n,
         min(coalesce(l.max_connections, d.max_connections)) as allowed
  from   subscription s
  join   connection_limit d on d.market = s.market and d.circle = '*'
  left   join connection_limit l on l.market = s.market and l.circle = s.circle
  where  s.market = 'IN' and s.status = 'ACTIVE'
  group  by person_ref
)
select person_ref, n, allowed from held where n > allowed;`, note: 'An operator can only count its own connections; the cross-operator total is established through the government’s systems. How the stricter limit applies to a person with connections in several circles should be read from the DoT order itself; the query shows one conservative reading.' },
    { title: 'Tax-inclusive and tax-added prices (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

record Charge(String label, BigDecimal amount) {}
record PricedOffer(BigDecimal customerPays, BigDecimal netRevenue, List<Charge> taxLines) {}

sealed interface TaxModel permits Inclusive, Added {
    PricedOffer price(BigDecimal listedPrice);
}

/** India (GST 18%) and EU consumer prices (VAT): the listed price already contains the tax. */
record Inclusive(String name, BigDecimal rate) implements TaxModel {
    public PricedOffer price(BigDecimal listed) {
        BigDecimal net = listed.divide(BigDecimal.ONE.add(rate), 2, RoundingMode.HALF_UP);
        return new PricedOffer(listed, net, List.of(new Charge(name, listed.subtract(net))));
    }
}

/** US: the plan price is net; federal, state and local charges are added per service address. */
record Added(List<Charge> ratesByAuthority) implements TaxModel {
    public PricedOffer price(BigDecimal listed) {
        List<Charge> lines = ratesByAuthority.stream()
                .map(c -> new Charge(c.label(), listed.multiply(c.amount()).setScale(2, RoundingMode.HALF_UP)))
                .toList();
        BigDecimal total = lines.stream().map(Charge::amount).reduce(listed, BigDecimal::add);
        return new PricedOffer(total, listed, lines);
    }
}
// new Inclusive("GST", new BigDecimal("0.18")).price(new BigDecimal("299"))
//   -> customer pays 299.00, net revenue 253.39, GST 45.61
// A US 'Added' model needs a rate table by jurisdiction; the rates here would be illustrative.`, note: 'The classic bug is computing 18% <b>of</b> the inclusive price (53.82) instead of backing it out (45.61). Revenue, ARPU and the licence-fee base are all computed on the net amount.' }
  ]
});
