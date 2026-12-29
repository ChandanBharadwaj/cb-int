IA.register({
  track: 'domain',
  slug: 'cmp-asset-management',
  title: 'Asset management: India & global peers compared',
  tagline: 'The same business under three rulebooks: <b>US</b> (’40 Act, SEC), <b>EU</b> (UCITS) and <b>India</b> (SEBI, AMFI, RTAs), with the global and Indian firms an engineer from this domain could work for. Every figure carries its period.',
  tldr: {
    problem: 'A fund is a fund everywhere: pooled money, a daily price, a register of owners. But the regulator, the legal structure, the identifiers, the order cut-off, the settlement cycle and the retirement system change at every border. Code written for one market fails quietly in the next, and an interviewer in Mumbai or Bengaluru will test exactly those differences.',
    model: 'Hold the <b>roles</b> constant and swap the <b>rule tables</b>. Every market has a regulator, a fund law, a manager, a safekeeper of assets, a keeper of the investor register, a distributor and a retirement wrapper. In the US these are the SEC, the Investment Company Act of 1940, the adviser, the custodian and the transfer agent. In the EU: ESMA and national regulators, UCITS, the management company and the depositary. In India: SEBI, the Mutual Funds Regulations, the <b>sponsor / trustee / AMC</b> three-tier structure, the custodian and the <b>RTA</b> (CAMS or KFintech).',
    hook: 'In India the NAV you get depends on <b>when the fund can use your money</b>, not when you clicked. Order at 11:00, money arrives at 15:20: you get the next business day’s price.',
    facts: [
      { v: 'T+1', l: 'settlement for all listed Indian equities since 27 January 2023. The US moved to T+1 on 28 May 2024; the EU is scheduled for 11 October 2027' },
      { v: '3 days', l: 'the limit in working days for an Indian mutual fund to pay redemption proceeds (SEBI circular of November 2022; 5 for funds mostly invested overseas)' },
      { v: '₹10 lakh', l: 'minimum investment per investor (by PAN) in a Specialised Investment Fund, the category SEBI opened on 1 April 2025' }
    ]
  },
  intro: {
    what: 'This page compares the business described in <a href="am-how-it-works.html">how asset management works</a> across markets, with <b>India</b> in depth. It names the large global managers and the large Indian <b>asset management companies (AMCs)</b>, and lists what an engineer must relearn when moving between them. The US firm profile is in <a href="co-fidelity.html">Fidelity Investments</a>. Two reading aids: Indian amounts use <b>lakh</b> (100,000) and <b>crore</b> (10 million), so ₹1 lakh crore is ₹1 trillion; and tax rules are left at principle level because they change in most Union Budgets.',
    analogy: { icon: '🚗', title: 'Same car, different road rules', text: 'An engine, four wheels and a steering wheel are the same in every country. Which side you drive on, the speed limits, the number plate format and who issues your licence are not. A driver who ignores that crashes at the first junction. The fund is the car; cut-offs, identifiers and regulators are the road rules.' },
    steps: [
      { t: 'Who regulates and under which law', d: '<b>US</b>: SEC, with FINRA for brokers and the Department of Labor for workplace plans; funds are registered under the Investment Company Act of 1940. <b>EU</b>: the UCITS Directive for retail funds and AIFMD for alternatives, supervised nationally with ESMA coordinating; MiFID II governs distribution. <b>UK</b>: the FCA. <b>India</b>: SEBI. The SEBI (Mutual Funds) Regulations, 2026 replaced the 1996 regulations from 1 April 2026.' },
      { t: 'How the fund is built', d: 'India uses a <b>three-tier structure</b>: a <b>sponsor</b> sets up the mutual fund as a <b>trust</b>; <b>trustees</b> hold the assets for unitholders and supervise; the <b>AMC</b> manages the schemes for a fee. A SEBI-registered <b>custodian</b> holds the securities and a <b>registrar and transfer agent (RTA)</b> keeps the investor records. A US fund is a trust or corporation with its own board that hires an adviser. A UCITS has a management company and an independent <b>depositary</b> with oversight duties.' },
      { t: 'How investors are identified', d: 'India keys everything on the <b>PAN</b> (the tax number). KYC is done once and stored at a <b>KYC registration agency (KRA)</b>, then reused by every fund house. Holdings sit in a <b>folio</b> at the RTA (statement-of-account form) or in a <b>demat</b> account at NSDL or CDSL. The US uses the SSN or TIN and account numbers; the EU uses national identifiers and the LEI for entities.' },
      { t: 'When an order gets its price', d: 'All three use <b>forward pricing</b>: the next NAV to be calculated. The US cut-off is normally the 4 p.m. ET market close. A UCITS sets its own dealing cut-off in the prospectus. India adds a second condition: the money must be <b>available for utilisation</b> by the fund before the cut-off.', code: 'India, purchases (rule in force since 1 Feb 2021 for all amounts):\nequity/debt schemes  cut-off 15:00 → that day’s NAV\nliquid & overnight   cut-off 13:30 → NAV of the day before' },
      { t: 'How it is sold and who gets paid', d: 'Indian schemes have a <b>direct plan</b> (no distributor, lower expense ratio, its own NAV; mandatory since 1 January 2013) and a <b>regular plan</b> whose expenses include a <b>trail commission</b> paid to an AMFI-registered distributor identified by an <b>ARN</b>. The US uses share classes and 12b-1 fees; the EU and UK restrict commissions on independent advice. See <a href="am-distribution-recordkeeping.html">distribution</a>.' },
      { t: 'Where retirement money goes', d: 'US: employer 401(k) plans and personal IRAs. India: the mandatory <b>EPF</b> run by the EPFO for salaried staff, the <b>NPS</b> regulated by the PFRDA, and since 1 April 2025 the Unified Pension Scheme for central government employees. Mutual funds in India are mostly bought directly by households through monthly <b>SIPs</b>, not through an employer plan.' }
    ],
    widget: 'cmp-asset-management-intro',
    terms: [
      ['AMC', 'Asset management company: the Indian term for the fund manager. One AMC per mutual fund.'],
      ['AMFI', 'Association of Mutual Funds in India: the industry body. It registers distributors (ARN), publishes daily NAVs and monthly industry data.'],
      ['RTA', 'Registrar and transfer agent: keeps investor folios and processes transactions for the AMC. CAMS and KFintech serve almost the whole industry.'],
      ['Folio', 'An investor’s account number with one fund house. One PAN can have many folios.'],
      ['SIP', 'Systematic investment plan: a standing monthly purchase of a fixed rupee amount, usually by bank mandate.'],
      ['TER / BER', 'Total expense ratio. From 1 April 2026 SEBI caps a base expense ratio (BER) by scheme type and size; brokerage and statutory levies are charged on top.'],
      ['UCITS', 'The EU’s harmonised retail fund regime. A UCITS authorised in one member state can be sold across the EU.'],
      ['PMS / AIF / SIF', 'Indian products above the mutual fund: portfolio management services (minimum ₹50 lakh), alternative investment funds (normally ₹1 crore) and specialised investment funds (₹10 lakh).']
    ]
  },
  visual: {
    title: 'Market switcher and Indian NAV-applicability picker',
    caption: 'Switch between the US, EU (UCITS) and India: the rows stay the same so you can read across. Below, pick a scheme type, the time your purchase application was received, when the money reached the fund, and whether the day is a Friday. The picker applies the Indian rule and tells you which day’s NAV you get and why.'
  },
  gotchas: [
    { trap: 'Assuming the order time decides the NAV in India', why: 'Since 1 February 2021 the applicable NAV for purchases of any size depends on <b>realisation of funds</b>: the closing NAV of the day on which the money is available for the scheme to use before the cut-off. A UPI or net-banking payment made at 14:50 can reach the fund’s account after 15:00, and a mandate debit can take a day.', fix: 'Model two timestamps per purchase: application received and funds available for utilisation. Price on the later one. Never promise an NAV date on the order screen without the payment status.' },
    { trap: 'Applying equity logic to liquid and overnight funds', why: 'These schemes use the NAV of the <b>day before</b> the day the money is in before 1:30 p.m., because the money is invested the same day and earns that night’s return. They publish an NAV for every calendar day, including weekends. Redemption cut-off is 3 p.m.; for overnight schemes an online redemption cut-off of 7 p.m. applies from 1 June 2025.', fix: 'Keep cut-off time, NAV offset and “NAV on non-business days” as attributes of the scheme category with effective dates, not as constants. Re-check the SEBI master circular before coding a number.' },
    { trap: 'Treating direct and regular plans as one fund', why: 'They share a portfolio but have different expense ratios, so they have <b>different NAVs and different ISINs</b>. Add the growth and income-distribution options and one scheme has four or more unit classes. A wrong mapping buys the right scheme at the wrong price.', fix: 'Key holdings and NAVs on the ISIN (or AMFI scheme code) of the plan and option, never on the scheme name. See <a href="am-reference-data.html">reference data</a>.' },
    { trap: 'Reusing US identifiers and number formats', why: 'There is no CUSIP in India: instruments carry an ISIN issued by NSDL (mutual fund units start with <code>INF</code>, company securities with <code>INE</code>) and schemes have an AMFI code. Investors are keyed on a 10-character PAN, not a 9-digit SSN. Amounts are grouped 2-2-3 (₹1,23,45,678) and quoted in lakh and crore.', fix: 'Make identifier type, validation and number formatting locale-driven. Store amounts as plain decimals with a currency; format only at the edge.' },
    { trap: 'Hard-coding tax', why: 'Indian capital-gains rules for fund units depend on asset mix and holding period and have been changed several times in recent Union Budgets. Securities transaction tax applies on some redemptions and a stamp duty of 0.005% applies on purchases (since 1 July 2020). US and EU rules differ again: cost-basis reporting on Form 1099-B, withholding and so on.', fix: 'Put rates, thresholds and holding periods in an effective-dated rule table owned by a tax specialist. Keep tax lots per purchase so that any method (FIFO is the Indian default) can be applied.' },
    { trap: 'Assuming one calendar', why: 'An Indian scheme’s business day needs the stock exchange, the money market and the banks to be open. They do not always coincide: settlement holidays exist when banks are closed but exchanges trade. Funds investing abroad add foreign calendars. US bond and equity markets also differ.', fix: 'Hold calendars per market and per purpose (trading, settlement, bank, NAV) and derive a scheme’s business day from the set it needs.' },
    { trap: 'Figures on this page go stale', why: 'Industry AUM, SIP flows, AMC rankings, peer AUM and SEBI limits change monthly or yearly. India’s industry AUM was ₹88.89 lakh crore in November 2026; it will not be next quarter.', fix: 'Refresh from the AMFI monthly note (amfiindia.com), SEBI circulars (sebi.gov.in) and each peer’s latest quarterly results before an interview. Quote the month.' }
  ],
  scenarios: [
    { title: 'SIP debited on Friday, units allotted at Monday’s NAV', symptom: 'An investor’s SIP date is Friday. The bank account is debited on Friday morning, the market rises 2% that day, and the statement shows units allotted at Monday’s higher NAV, so fewer units. Support tickets say “you delayed my order”.', diagnose: 'Compare the debit timestamp at the bank with the credit timestamp in the scheme’s collection account. The mandate debit was settled to the fund on Monday.', cause: 'NAV applicability follows the day funds are available for utilisation. A mandate (NACH) debit is not an instant credit to the scheme.', fix: '<p>The allotment is correct under the rule. Fix the <b>communication</b>: show “payment in transit” and the expected NAV date, and state the rule in the confirmation. Offer faster payment rails for lump sums. Do not “correct” the NAV date: that would break equal treatment of unitholders.</p>' },
    { title: 'US holiday logic ported to an Indian product', symptom: 'On an Indian settlement holiday the system strikes orders and sends them, but the cash leg does not move. Next day’s reconciliation shows unfunded purchases.', cause: 'The code had one “is business day” function driven by the exchange calendar. That day the exchange was open and banks were closed.', fix: '<p>Split the calendar by purpose and derive the scheme’s business day from all calendars it depends on. Add a daily check that every priced purchase has a matching credit before units are confirmed.</p>', fixCode: '-- a scheme business day needs every calendar it depends on to be open\nSELECT d.day FROM calendar_day d\nWHERE d.market = \'IN\' AND d.day = DATE \'2026-12-04\'\n  AND d.exchange_open AND d.bank_open AND d.money_market_open;', lang: 'sql' },
    { title: 'Regular-plan ISIN mapped to a direct-plan order', symptom: 'A platform shows returns slightly higher than the investor’s statement from the RTA. The gap grows by about the commission rate each year.', diagnose: 'Compare ISIN and AMFI scheme code on the platform’s holding with the folio statement.', cause: 'The scheme master matched on scheme name. The investor holds the regular plan; the platform priced it with the direct plan’s NAV.', fix: '<p>Rebuild the scheme master keyed on ISIN, with plan (direct or regular) and option (growth or IDCW) as explicit attributes. Reprice history and add a nightly reconciliation of units and value against the RTA feed.</p>' },
    { title: 'A dashboard reports India as ten times too large', symptom: 'A global AUM dashboard shows the Indian fund range at ₹8,889 lakh crore.', cause: 'The source file was in ₹ crore; the loader assumed ₹ lakh and then converted. Unit errors of 10× or 100× are common where files carry bare numbers in crore, lakh or millions.', fix: '<p>Carry the unit in the data contract, convert to base currency units at ingest, and add a sanity check against the published industry total (₹88.89 lakh crore in November 2026 is ₹88.89 trillion).</p>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Indian purchase rule: the later of “application received” and “funds available” decides the NAV day. 4 December 2026 is a Friday. What does this print?', code: `import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public class Main {
    enum Scheme { LIQUID_OVERNIGHT, OTHER }

    static LocalDate nextBusinessDay(LocalDate d) {          // weekends only; real code adds a holiday calendar
        LocalDate n = d.plusDays(1);
        while (n.getDayOfWeek() == DayOfWeek.SATURDAY || n.getDayOfWeek() == DayOfWeek.SUNDAY) n = n.plusDays(1);
        return n;
    }

    // India, purchases: the later of "application received" and "funds available for utilisation" decides
    static LocalDate navDate(Scheme s, LocalDateTime application, LocalDateTime fundsAvailable) {
        LocalDateTime effective = application.isAfter(fundsAvailable) ? application : fundsAvailable;
        LocalDate day = effective.toLocalDate();
        LocalTime cutOff = s == Scheme.LIQUID_OVERNIGHT ? LocalTime.of(13, 30) : LocalTime.of(15, 0);
        boolean inTime = !effective.toLocalTime().isAfter(cutOff);
        if (s == Scheme.OTHER) return inTime ? day : nextBusinessDay(day);
        return inTime ? day.minusDays(1) : nextBusinessDay(day).minusDays(1);   // "day preceding", calendar days
    }

    public static void main(String[] a) {
        LocalDate fri = LocalDate.of(2026, 12, 4);                              // a Friday
        LocalDateTime app = fri.atTime(11, 0);
        System.out.println("equity, funds Fri 14:00 -> " + navDate(Scheme.OTHER, app, fri.atTime(14, 0)));
        System.out.println("equity, funds Fri 15:20 -> " + navDate(Scheme.OTHER, app, fri.atTime(15, 20)));
        System.out.println("liquid, funds Fri 12:00 -> " + navDate(Scheme.LIQUID_OVERNIGHT, app, fri.atTime(12, 0)));
        System.out.println("liquid, funds Fri 14:00 -> " + navDate(Scheme.LIQUID_OVERNIGHT, app, fri.atTime(14, 0)));
    }
}`, options: ['equity, funds Fri 14:00 -> 2026-12-04\nequity, funds Fri 15:20 -> 2026-12-07\nliquid, funds Fri 12:00 -> 2026-12-03\nliquid, funds Fri 14:00 -> 2026-12-06', 'equity, funds Fri 14:00 -> 2026-12-04\nequity, funds Fri 15:20 -> 2026-12-04\nliquid, funds Fri 12:00 -> 2026-12-04\nliquid, funds Fri 14:00 -> 2026-12-04', 'equity, funds Fri 14:00 -> 2026-12-04\nequity, funds Fri 15:20 -> 2026-12-05\nliquid, funds Fri 12:00 -> 2026-12-03\nliquid, funds Fri 14:00 -> 2026-12-04', 'equity, funds Fri 14:00 -> 2026-12-04\nequity, funds Fri 15:20 -> 2026-12-07\nliquid, funds Fri 12:00 -> 2026-12-04\nliquid, funds Fri 14:00 -> 2026-12-07'], answer: 0, run: true, expect: 'equity, funds Fri 14:00 -> 2026-12-04\nequity, funds Fri 15:20 -> 2026-12-07\nliquid, funds Fri 12:00 -> 2026-12-03\nliquid, funds Fri 14:00 -> 2026-12-06', explain: 'Equity with money in by 15:00 gets <b>Friday’s</b> NAV; money at 15:20 misses the cut-off, so the next business day, <b>Monday 7th</b>. A liquid fund with money in by 13:30 gets the NAV of the day before, <b>Thursday 3rd</b>. After 13:30 it gets the NAV of the day before the next business day: Monday minus one calendar day is <b>Sunday 6th</b>. Liquid funds publish an NAV for every calendar day, so the investor earns Friday and Saturday night’s accrual only from when the fund could invest the money.' },
    { kind: 'predict', q: 'A ₹10,000 SIP instalment. Stamp duty of 0.005% is charged on the amount invested (India, since 1 July 2020). NAV is 43.2167 and units are truncated to 3 decimals. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal sip = new BigDecimal("10000.00");            // monthly SIP instalment in rupees
        BigDecimal stampDutyRate = new BigDecimal("0.00005");   // 0.005% on mutual fund purchases (India, since 1 July 2020)
        BigDecimal nav = new BigDecimal("43.2167");             // NAV per unit, 4 decimals

        // duty is charged on the amount actually invested: invested = sip / (1 + rate)
        BigDecimal invested = sip.divide(BigDecimal.ONE.add(stampDutyRate), 2, RoundingMode.HALF_UP);
        BigDecimal duty = sip.subtract(invested);
        BigDecimal units = invested.divide(nav, 3, RoundingMode.DOWN);

        System.out.println("duty " + duty + " | invested " + invested + " | units " + units);
    }
}`, options: ['duty 0.50 | invested 9999.50 | units 231.380', 'duty 5.00 | invested 9995.00 | units 231.276', 'duty 0.50 | invested 9999.50 | units 231.381', 'duty 0.00 | invested 10000.00 | units 231.392'], answer: 0, run: true, expect: 'duty 0.50 | invested 9999.50 | units 231.380', explain: '10,000 / 1.00005 = 9,999.50 invested, so the duty is <b>₹0.50</b>. 9,999.50 / 43.2167 = 231.3804…, truncated to <b>231.380</b> units. Two engineering points: 0.005% is 0.00005, not 0.0005 or 0.005; and the rounding rule for units (truncate or round, how many decimals) is set by the fund and its RTA, so it belongs in configuration and must match the RTA to the last digit or reconciliation breaks.' },
    { kind: 'predict', q: 'AMFI figures for November 2026: industry AUM ₹88.89 lakh crore, SIP contribution ₹31,965 crore in the month. Convert and annualise. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal CRORE = new BigDecimal("10000000");          // 1 crore = 10^7
    static final BigDecimal LAKH = new BigDecimal("100000");             // 1 lakh  = 10^5

    public static void main(String[] a) {
        // AMFI, November 2026
        BigDecimal industryAum = new BigDecimal("88.89").multiply(LAKH).multiply(CRORE);   // Rs 88.89 lakh crore
        BigDecimal sipMonth = new BigDecimal("31965").multiply(CRORE);                     // Rs 31,965 crore

        BigDecimal aumTrillionInr = industryAum.movePointLeft(12).setScale(2, RoundingMode.HALF_UP);
        BigDecimal sipAnnualLakhCrore = sipMonth.multiply(new BigDecimal("12")).divide(LAKH.multiply(CRORE), 2, RoundingMode.HALF_UP);
        BigDecimal pctOfAum = sipMonth.multiply(new BigDecimal("1200")).divide(industryAum, 1, RoundingMode.HALF_UP);

        System.out.println("INR " + aumTrillionInr + " trillion | SIP run-rate " + sipAnnualLakhCrore + " lakh crore a year | " + pctOfAum + "% of AUM");
    }
}`, options: ['INR 88.89 trillion | SIP run-rate 3.84 lakh crore a year | 4.3% of AUM', 'INR 8.89 trillion | SIP run-rate 3.84 lakh crore a year | 43.2% of AUM', 'INR 88.89 trillion | SIP run-rate 0.32 lakh crore a year | 0.4% of AUM', 'INR 888.90 trillion | SIP run-rate 38.36 lakh crore a year | 4.3% of AUM'], answer: 0, run: true, expect: 'INR 88.89 trillion | SIP run-rate 3.84 lakh crore a year | 4.3% of AUM', explain: 'One lakh crore is 10<sup>5</sup> × 10<sup>7</sup> = 10<sup>12</sup>, so ₹88.89 lakh crore is <b>₹88.89 trillion</b>. 31,965 crore × 12 = 383,580 crore = <b>3.84 lakh crore</b> a year, which is <b>4.3%</b> of industry AUM. That steady monthly retail flow is the feature that most distinguishes the Indian industry: it plays the role that payroll contributions to 401(k) plans play in the US.' },
    { kind: 'concept', q: 'In the Indian three-tier structure, who legally holds the scheme’s assets for the benefit of unitholders?', options: ['The AMC', 'The sponsor', 'The trustees of the mutual fund trust', 'The RTA'], answer: 2, explain: 'The mutual fund is a trust. The trustees (often a trustee company) hold the property for unitholders and supervise the AMC. The AMC manages for a fee, the sponsor set the structure up and owns the AMC, the custodian safekeeps the securities and the RTA keeps investor records.' },
    { kind: 'concept', q: 'An investor holds a scheme’s regular plan and switches to its direct plan. Technically this is:', options: ['A change of a flag on the folio with no transaction', 'A redemption from one unit class and a purchase of another, at their respective NAVs', 'A transfer between RTAs', 'Not allowed'], answer: 1, explain: 'The plans are separate unit classes with separate NAVs and ISINs. A switch is a sell and a buy, so exit load and capital-gains tax can apply. Systems that model “plan” as a mutable attribute of a holding get this wrong.' },
    { kind: 'concept', q: 'Which pair is the closest functional match?', options: ['Indian RTA ↔ US transfer agent', 'Indian trustee ↔ US FINRA', 'AMFI ↔ SEC', 'KRA ↔ US custodian'], answer: 0, explain: 'Both keep the fund’s register of unitholders and process transactions. Differences: two RTAs serve nearly all Indian AMCs and also power shared industry utilities, while US transfer agency is spread across fund groups and service providers and much retail holding is in broker omnibus accounts. AMFI is an industry body, not a regulator. A KRA stores KYC records.' },
    { kind: 'concept', q: 'A US 401(k) recordkeeping engineer joins an Indian retirement platform. Which mapping is right?', options: ['401(k) plan ↔ mutual fund SIP', 'Recordkeeper ↔ central recordkeeping agency (CRA) of the NPS; asset manager ↔ pension fund manager', 'Plan sponsor ↔ AMFI', 'IRA ↔ demat account'], answer: 1, explain: 'In the National Pension System the PFRDA regulates, CRAs (Protean, KFintech and CAMS) keep subscriber accounts, and separately registered pension funds invest the money. That split of recordkeeping from investment mirrors the US plan model, although the NPS is a national scheme, not an employer’s own plan.' },
    { kind: 'concept', q: 'Why can the same trade settle on different dates in a global fund’s books in 2026?', options: ['Custodians choose settlement dates freely', 'Settlement cycles differ by market: T+1 in the US and India, T+2 in the EU and UK until October 2027', 'NAV is struck weekly in Europe', 'ISINs differ by country'], answer: 1, explain: 'The settlement cycle is a market convention fixed by regulation. A fund selling EU shares (T+2) to fund a US purchase (T+1) has a one-day cash gap. Keep the cycle in an effective-dated rule table: India changed in January 2023, the US in May 2024, the EU, UK and Switzerland plan to move on 11 October 2027. India has also offered an optional same-day (T+0) cycle for a set of stocks since March 2024; check its current scope before relying on it.' }
  ],
  interview: [
    { q: 'Compare how a mutual fund is structured in the US, the EU and India.', a: '<ul><li><b>US</b>: a trust or corporation registered under the Investment Company Act of 1940, with its own board (independent majority in practice), which hires the adviser, custodian, transfer agent and distributor.</li><li><b>EU (UCITS)</b>: a contractual fund or investment company (FCP, SICAV, ICAV) run by a <b>management company</b>, with an independent <b>depositary</b> that safekeeps assets and oversees the manager. Mostly domiciled in Luxembourg or Ireland and passported across the EU.</li><li><b>India</b>: a <b>trust</b> set up by a <b>sponsor</b>; <b>trustees</b> protect unitholders; the <b>AMC</b> manages; a custodian and an RTA are appointed. SEBI approves each tier.</li></ul><p>Same idea in all three: the manager never holds the assets, and someone independent watches it.</p>', lvl: 'core' },
    { q: 'How is the applicable NAV decided for an Indian mutual fund purchase?', a: '<p>Forward pricing with a realisation condition. For equity and debt schemes other than liquid and overnight: application received and funds available for utilisation by <b>3:00 p.m.</b> on a business day → that day’s closing NAV; otherwise the next business day’s. For <b>liquid and overnight</b> schemes the cut-off is <b>1:30 p.m.</b> and the NAV is that of the day <b>before</b> the day the conditions are met. The rule has applied to all amounts since 1 February 2021. Redemptions use a 3 p.m. cut-off; overnight schemes got a 7 p.m. online redemption cut-off from 1 June 2025. Always confirm against the current SEBI master circular.</p>', fu: 'How would you model this so a rule change needs no code release?', lvl: 'core' },
    { q: 'What do CAMS and KFintech do, and why does it matter for system design?', a: '<p>They are the two <b>RTAs</b> that serve almost all Indian AMCs. CAMS reports a share of about 68% of industry average AUM in its annual reports and KFintech has most of the rest. They keep folios, process purchases, redemptions, switches and SIPs, compute units, pay out, and produce statements and tax reports. Together they run <b>MF Central</b>, a common investor-servicing platform. For design this means integration is with a small number of industry utilities (the RTAs, MF Utilities, the exchange platforms BSE StAR MF and NSE NMF, the depositories, the KRAs) through their file and API formats, and your records must reconcile to the RTA, which is the book of record.</p>', lvl: 'core' },
    { q: 'Direct plan versus regular plan: what is the difference in data and money?', a: '<p>Same portfolio, different expenses. The regular plan’s expense ratio includes distributor commission, paid as <b>trail</b> (a percentage of assets for as long as the investor stays); upfront commission has been banned since 2018, with narrow exceptions. The direct plan excludes it, so its NAV grows faster. Data: separate ISIN, scheme code and NAV series; the transaction carries the distributor’s <b>ARN</b> (and the employee’s EUIN) for a regular plan or the word DIRECT. An investment adviser registered with SEBI (RIA) charges a fee and must use direct plans.</p>', lvl: 'core' },
    { q: 'How do expense limits and scheme categories work in India after the 2026 changes?', a: '<p><b>Categories</b>: SEBI’s 2017 categorisation circular fixed one scheme per category per AMC and defined <b>large cap</b> as the 1st to 100th company by full market capitalisation, <b>mid cap</b> as the 101st to 250th and <b>small cap</b> as the 251st onwards, on a list AMFI refreshes every six months. A revised categorisation circular was issued on 26 February 2026; read it for the current category list and limits. <b>Expenses</b>: SEBI caps fund expenses by regulation, unlike the US where fees are disclosed and overseen by the fund board. Under the SEBI (Mutual Funds) Regulations, 2026, effective 1 April 2026, the cap applies to a <b>base expense ratio</b> that steps down as scheme assets grow and is lower for passive funds (index funds and ETFs were reported at 0.90%, down from 1.00%). Brokerage within set limits and statutory levies such as GST and stamp duty are charged on top, so TER = BER + brokerage + regulatory and statutory levies. Check the regulation’s slab table before quoting any other number.</p>', lvl: 'deep' },
    { q: 'Who are the large global managers and how do their ownership models differ?', a: '<ul><li><b>BlackRock</b>: listed; $15.5tn AUM at 30 Sep 2026; iShares ETFs and the Aladdin platform.</li><li><b>Vanguard</b>: owned by its US funds and so by their investors; about $12tn at 31 Dec 2025; index funds at cost.</li><li><b>Fidelity Investments</b>: private; $7.8tn managed and $19.9tn administered at 30 June 2026.</li><li><b>State Street Investment Management</b>: part of a listed custody bank; $6.31tn at 30 Sep 2026; the SPDR ETFs.</li><li><b>J.P. Morgan Asset &amp; Wealth Management</b>: division of a listed bank; $5.2tn AUM at 30 Sep 2026.</li><li><b>Capital Group</b>: private, employee-owned; more than $3.6tn at 30 June 2026; active, American Funds.</li><li><b>Amundi</b>: listed in Paris, majority-owned by Crédit Agricole; about €2.58tn at 30 Sep 2026; Europe’s largest.</li><li><b>T. Rowe Price</b>: listed; $1.86tn at 30 Sep 2026; active and retirement-heavy.</li><li><b>Charles Schwab</b>: listed broker and custodian; $13.33tn total client assets at 30 Sep 2026. Compare it with Fidelity’s administered assets, not with AUM.</li></ul>', fu: 'Why does ownership matter for product pricing?', lvl: 'core' },
    { q: 'Describe the Indian mutual fund industry in numbers.', a: '<p>From AMFI for <b>November 2026</b>: industry AUM about <b>₹88.89 lakh crore</b>, monthly SIP contribution <b>₹31,965 crore</b>, about <b>28.96 crore folios</b>, and passive funds about ₹15.95 lakh crore (roughly 18% of AUM). The largest AMCs by AMFI quarterly average AUM for April–June 2026 were <b>SBI Mutual Fund</b> (about ₹12.57 lakh crore), <b>ICICI Prudential</b> (₹11.15 lakh crore) and <b>HDFC</b> (₹9.35 lakh crore), followed by Nippon India and Kotak. Listed AMCs include HDFC AMC, Nippon Life India AMC, UTI AMC, Aditya Birla Sun Life AMC and, since 19 December 2025, ICICI Prudential AMC. Check the current listing status of SBI Funds Management before saying it is unlisted. A new entrant, <b>Jio BlackRock</b>, got SEBI approval in May 2025 and raised about ₹17,800 crore in its first debt fund offers in July 2025.</p>', lvl: 'core' },
    { q: 'How does retirement saving compare: US, India, UK, Australia?', a: '<ul><li><b>US</b>: voluntary employer plans (401(k), 403(b)) under ERISA plus personal IRAs; a private recordkeeper per plan.</li><li><b>India</b>: mandatory <b>EPF</b> for covered salaried employees (employee and employer each contribute 12% of basic wages, administered by the EPFO); the <b>NPS</b> under the PFRDA with central recordkeeping agencies (Protean, KFintech, CAMS) and separate pension fund managers; the <b>Unified Pension Scheme</b> from 1 April 2025 as an option for central government staff, run on the NPS infrastructure.</li><li><b>UK</b>: automatic enrolment into a workplace pension, minimum total contribution 8% of qualifying earnings.</li><li><b>Australia</b>: compulsory superannuation, employer contribution 12% from 1 July 2025.</li></ul><p>For an engineer the constant is the recordkeeping pattern: contributions by source, unitisation, netting and reconciliation (<a href="am-distribution-recordkeeping.html">details</a>).</p>', lvl: 'core' },
    { q: 'What sits above mutual funds in India for wealthier investors?', a: '<ul><li><b>SIF</b> (specialised investment fund): offered by mutual funds under a separate brand since 1 April 2025, minimum ₹10 lakh per PAN across strategies, more flexible strategies including limited short exposure.</li><li><b>PMS</b> (portfolio management services): a separately managed account, minimum ₹50 lakh per client, kept in the Portfolio Managers Regulations notified in October 2026, which take effect on 1 April 2027.</li><li><b>AIF</b> (alternative investment fund): pooled private funds in Categories I (venture, infrastructure, social), II (private equity, private credit) and III (hedge-style, may use leverage); minimum normally ₹1 crore per investor.</li></ul><p>Accredited investors get relaxations. Also know <b>GIFT City</b>: funds set up in India’s international financial services centre are regulated by the IFSCA, not SEBI, and operate in foreign currency.</p>', lvl: 'deep' },
    { q: 'You are moving a fund platform from the US to India. What must be relearned?', a: '<ul><li><b>Identifiers</b>: PAN, folio, ISIN (INF…), AMFI code, ARN and EUIN instead of SSN, account, CUSIP and dealer number.</li><li><b>Cut-offs</b>: realisation-based NAV, different for liquid and overnight schemes.</li><li><b>Calendars</b>: exchange, bank and money-market holidays; calendar-day NAVs for liquid funds.</li><li><b>Holding form</b>: statement-of-account folios at the RTA versus demat units at NSDL or CDSL.</li><li><b>Tax lots</b>: FIFO by default, stamp duty on purchase, tax rules that change with the Budget.</li><li><b>Regulatory reports</b>: SEBI and AMFI disclosures (daily NAV on the AMFI and AMC websites by the evening deadline, 11 p.m. for most schemes under the master circular, monthly portfolio and AUM disclosures, half-yearly statements) instead of SEC forms N-PORT and N-CEN.</li><li><b>Units of money</b>: lakh and crore, 2-2-3 digit grouping.</li></ul>', fu: 'Which of these would you put in configuration and which in code?', lvl: 'deep' },
    { q: 'Where could someone with this experience work, in India and abroad?', a: '<p><b>Indian AMCs</b> (SBI, ICICI Prudential, HDFC, Nippon India, Kotak, Aditya Birla Sun Life, UTI and newer houses), the <b>RTAs</b> CAMS and KFintech, depositories and exchange platforms, wealth and broking platforms that distribute funds, and NPS intermediaries. <b>Global capability centres</b>: several global managers and custodians, among them Fidelity (Bengaluru and Chennai), BlackRock, J.P. Morgan and State Street, publicly run technology and operations centres in India; check each firm’s careers site for current locations. Abroad: any manager, broker, recordkeeper or fund administrator. What to learn first for an Indian role: the SEBI framework, RTA integration and the NAV rules on this page. A historical note: Fidelity’s Indian mutual fund business, which belonged to the separate company Fidelity International, was sold to L&amp;T Finance in 2012.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><ul><li><a href="https://www.amfiindia.com/uploads/AMFI_Monthly_Note_Nov2026_de9a67eb76.pdf" target="_blank" rel="noopener">AMFI monthly note, November 2026</a>, cross-checked with <a href="https://www.venturasecurities.com/news/mutual-funds/mutual-fund-aum-rises-6-6-to-88-89-lakh-crore-in-november-despite-net-outflows/" target="_blank" rel="noopener">Ventura</a> and <a href="https://upstox.com/news/personal-finance/mutual-funds/amfi-november-2026-data-equity-inflows-fall-79-to-rs-6-929-crore-as-aum-rises-to-rs-88-89-lakh-crore/article-204792/" target="_blank" rel="noopener">Upstox</a>: industry AUM, SIP, folios, passive AUM for November 2026.</li><li><a href="https://morningstar.in/tools/mutual-fund-amfi-average-aum-by-fund-house.aspx" target="_blank" rel="noopener">AMFI average AUM by fund house (Morningstar India tool)</a>: AMC ranking, April–June 2026 quarter.</li><li><a href="https://www.business-standard.com/markets/mutual-fund/new-mf-rules-from-april-1-sebi-allows-performance-linked-expense-charging-126011601076_1.html" target="_blank" rel="noopener">Business Standard on the SEBI (Mutual Funds) Regulations, 2026</a>: effective 1 April 2026, base expense ratio.</li><li><a href="https://www.sebi.gov.in/legal/circulars/feb-2026/categorization-and-rationalization-of-mutual-fund-schemes_99983.html" target="_blank" rel="noopener">SEBI circular on scheme categorisation, 26 February 2026</a>.</li><li><a href="https://www.sebi.gov.in/legal/circulars/apr-2025/change-in-cut-off-timings-to-determine-applicable-nav-with-respect-to-repurchase-redemption-of-units-in-overnight-schemes-of-mutual-funds_93541.html" target="_blank" rel="noopener">SEBI circular on overnight scheme cut-offs, 22 April 2025</a> and <a href="https://www.taxmann.com/post/blog/mutual-fund-cut-off-time-applicable-nav" target="_blank" rel="noopener">Taxmann summary of cut-off times</a>.</li><li><a href="https://www.business-standard.com/article/markets/sebi-reduces-timelines-for-redemption-amount-dividend-payout-to-7-days-122112500887_1.html" target="_blank" rel="noopener">Business Standard on the November 2022 redemption-payout circular</a>.</li><li><a href="https://business-standard.com/finance/personal-finance/sebi-rolls-out-specialised-investment-fund-for-hnis-with-rs-10-lakh-minimum-124121800227_1.html" target="_blank" rel="noopener">Business Standard on SIFs</a> and <a href="https://www.businesstoday.in/personal-finance/story/pms-minimum-investment-stays-at-rs50-lakh-who-gets-access-to-professional-wealth-management-561141-2026-10-13" target="_blank" rel="noopener">Business Today on the PMS minimum (October 2026)</a>.</li><li><a href="https://www.business-standard.com/markets/news/icici-prudential-amc-makes-solid-d-st-debut-lists-at-20-premium-on-nse-bse-125121900211_1.html" target="_blank" rel="noopener">ICICI Prudential AMC listing, 19 December 2025</a>; <a href="https://www.business-standard.com/companies/news/jioblackrock-nfo-raises-17800-crore-top-15-fund-houses-125070700380_1.html" target="_blank" rel="noopener">Jio BlackRock first fund offers, July 2025</a>.</li><li><a href="https://www.camsonline.com/Annual_Report/FY2024-2025/about-cams.html" target="_blank" rel="noopener">CAMS annual report FY2024-25</a>: about 68% share of average AUM. <a href="https://pfrda.org.in/web/pfrda/intermediaries/central-record-keeping-agency" target="_blank" rel="noopener">PFRDA list of central recordkeeping agencies</a>; <a href="https://www.financialservices.gov.in/beta/ups" target="_blank" rel="noopener">Department of Financial Services on the UPS</a>.</li><li>Peers: <a href="https://www.sec.gov/Archives/edgar/data/0002012383/000119312526447043/blk-20260930.htm" target="_blank" rel="noopener">BlackRock 10-Q, 30 Sep 2026</a>; <a href="https://www.sec.gov/Archives/edgar/data/0000093751/000009375126000592/a3q26earningspressrelease.htm" target="_blank" rel="noopener">State Street Q3 2026 release</a>; <a href="https://www.sec.gov/Archives/edgar/data/0000019617/000162828026065582/a3q26erfex992supplement.htm" target="_blank" rel="noopener">JPMorgan Chase Q3 2026 supplement</a>; <a href="https://pressroom.aboutschwab.com/news-details/2026/Schwab-Delivers-Record-Net-New-Assets--Earnings/default.aspx" target="_blank" rel="noopener">Schwab Q3 2026 release</a>; <a href="https://about.amundi.com/shareholder-hub" target="_blank" rel="noopener">Amundi shareholder hub, 30 Sep 2026</a>; <a href="https://www.troweprice.com/en/us/about-us" target="_blank" rel="noopener">T. Rowe Price</a> (30 Sep 2026); <a href="https://www.capitalgroup.com/about-us.html" target="_blank" rel="noopener">Capital Group</a> (30 June 2026); <a href="https://www.vanguard.co.uk/content/dam/intl/europe/documents/en/vanguard-in-a-nutshell-eu-en.pdf" target="_blank" rel="noopener">Vanguard in a nutshell</a> (31 Dec 2025); <a href="https://about.fidelity.com/data-and-insights/q2-2026-business-update" target="_blank" rel="noopener">Fidelity Q2 2026 update</a>.</li><li><a href="https://www.morningstar.in/posts/8830/fund-times-fidelity-mf-sells-india-business-to-lnamp" target="_blank" rel="noopener">Morningstar India on the 2012 sale of Fidelity’s Indian fund business to L&amp;T Finance</a>.</li></ul><p>Worded loosely because sources were secondary or inconsistent: the exact new expense-ratio slabs, the current status of optional T+0 settlement (launched in March 2024; the broker roll-out deadline was extended in October 2025), the NAV publication deadline, and the Amundi euro figure (derived from one press report consistent with the company’s 11% growth statement).</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Settlement cycle as an effective-dated rule, not a constant', lang: 'java', code: `import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

enum Market { US, EU, IN }

/** One row of the rule table: "from this date, equities in this market settle T+n". */
record SettlementRule(Market market, LocalDate effectiveFrom, int daysAfterTrade) {}

final class SettlementCalendar {
    private static final List<SettlementRule> RULES = List.of(
        new SettlementRule(Market.US, LocalDate.of(2017, 9, 5), 2),
        new SettlementRule(Market.US, LocalDate.of(2024, 5, 28), 1),     // US moved to T+1
        new SettlementRule(Market.IN, LocalDate.of(2003, 4, 1), 2),
        new SettlementRule(Market.IN, LocalDate.of(2023, 1, 27), 1),     // India completed T+1
        new SettlementRule(Market.EU, LocalDate.of(2014, 10, 6), 2),
        new SettlementRule(Market.EU, LocalDate.of(2027, 10, 11), 1));   // planned EU move to T+1

    static int cycle(Market m, LocalDate tradeDate) {
        return RULES.stream()
            .filter(r -> r.market() == m && !r.effectiveFrom().isAfter(tradeDate))
            .max(Comparator.comparing(SettlementRule::effectiveFrom))
            .orElseThrow(() -> new IllegalStateException("no rule for " + m + " on " + tradeDate))
            .daysAfterTrade();
    }

    /** Settlement date = trade date + n business days in that market's settlement calendar. */
    static LocalDate settlementDate(Market m, LocalDate tradeDate, Set<LocalDate> holidays) {
        LocalDate d = tradeDate;
        for (int left = cycle(m, tradeDate); left > 0; ) {
            d = d.plusDays(1);
            boolean weekend = d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
            if (!weekend && !holidays.contains(d)) left--;
        }
        return d;
    }
}
// settlementDate(US, Fri 4 Dec 2026, {}) = Mon 7 Dec;  settlementDate(EU, Fri 4 Dec 2026, {}) = Tue 8 Dec`, note: 'The 2027 EU row is already in the table: a planned change is data with a future effective date. When the date moves, one row changes and no code is released.' },
    { title: 'Cut-off and NAV rules keyed by jurisdiction and date', lang: 'sql', code: `CREATE TABLE nav_rule (
  jurisdiction    text    NOT NULL,                 -- 'US', 'EU', 'IN'
  scheme_class    text    NOT NULL,                 -- 'EQUITY_DEBT', 'LIQUID_OVERNIGHT', 'ANY'
  txn_type        text    NOT NULL CHECK (txn_type IN ('PURCHASE','REDEMPTION')),
  effective_from  date    NOT NULL,
  cut_off_local   time    NOT NULL,                 -- in the market's time zone
  time_zone       text    NOT NULL,
  needs_funds     boolean NOT NULL,                 -- must cleared funds be in before the cut-off?
  nav_day_offset  int     NOT NULL,                 -- 0 = that day's NAV, -1 = previous calendar day's NAV
  source          text    NOT NULL,                 -- the regulation or circular this row implements
  PRIMARY KEY (jurisdiction, scheme_class, txn_type, effective_from)
);

INSERT INTO nav_rule VALUES
 ('US','ANY',             'PURCHASE',  DATE '1990-01-01','16:00','America/New_York', false,  0,'SEC Rule 22c-1 forward pricing; time per prospectus; nominal start date'),
 ('IN','EQUITY_DEBT',     'PURCHASE',  DATE '2021-02-01','15:00','Asia/Kolkata',     true,   0,'SEBI: NAV on realisation of funds, all amounts'),
 ('IN','LIQUID_OVERNIGHT','PURCHASE',  DATE '2021-02-01','13:30','Asia/Kolkata',     true,  -1,'SEBI master circular');
-- EU rows are per fund, not per country: a UCITS sets its dealing cut-off in its prospectus.

-- Which rule applies to this order?
SELECT r.*
FROM nav_rule r
WHERE r.jurisdiction = 'IN' AND r.scheme_class = 'LIQUID_OVERNIGHT' AND r.txn_type = 'PURCHASE'
  AND r.effective_from <= DATE '2026-12-04'
ORDER BY r.effective_from DESC
LIMIT 1;`, note: 'Each row cites the rule it implements, so a compliance reviewer can audit the table. Redemption rows are left out here. The 2025 change for online overnight redemptions (7 p.m.) would need a channel column; add columns when a regulator adds a dimension.' },
    { title: 'One interface, one strategy per market', lang: 'java', code: `import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

record PurchaseOrder(String instrumentId, LocalDateTime receivedAt, LocalDateTime fundsAvailableAt, boolean liquidOrOvernight) {}

/** What differs by market is behind this interface. What is common (order state machine, ledger, audit) is not. */
sealed interface NavPolicy permits UsForwardPricing, IndiaRealisationPricing {
    LocalDate navDate(PurchaseOrder o, BusinessCalendar cal);
}

interface BusinessCalendar { boolean isBusinessDay(LocalDate d); LocalDate next(LocalDate d); }

/** US: the order time alone decides; 4 p.m. Eastern close. */
record UsForwardPricing() implements NavPolicy {
    public LocalDate navDate(PurchaseOrder o, BusinessCalendar cal) {
        LocalDate d = o.receivedAt().toLocalDate();
        boolean inTime = cal.isBusinessDay(d) && !o.receivedAt().toLocalTime().isAfter(LocalTime.of(16, 0));
        return inTime ? d : cal.next(d);
    }
}

/** India: the later of order time and funds-available time decides; liquid schemes take the preceding day. */
record IndiaRealisationPricing() implements NavPolicy {
    public LocalDate navDate(PurchaseOrder o, BusinessCalendar cal) {
        LocalDateTime eff = o.receivedAt().isAfter(o.fundsAvailableAt()) ? o.receivedAt() : o.fundsAvailableAt();
        LocalDate d = eff.toLocalDate();
        LocalTime cutOff = o.liquidOrOvernight() ? LocalTime.of(13, 30) : LocalTime.of(15, 0);
        boolean inTime = cal.isBusinessDay(d) && !eff.toLocalTime().isAfter(cutOff);
        LocalDate pricingDay = inTime ? d : cal.next(d);
        return o.liquidOrOvernight() ? pricingDay.minusDays(1) : pricingDay;
    }
}`, note: 'In production the cut-off times come from the rule table in the previous tab rather than literals. The sealed interface makes the compiler list every market when a new operation is added.' }
  ]
});
