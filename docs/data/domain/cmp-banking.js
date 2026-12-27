IA.register({
  track: 'domain',
  slug: 'cmp-banking',
  title: 'Banking: India & global peers compared',
  tagline: 'The business of a bank is the same everywhere. What changes by country is the <b>regulator</b>, the <b>payment rails</b>, the <b>identifiers</b>, the <b>reserve and capital numbers</b> and the <b>calendar</b>. This page puts India next to Switzerland, the EU, the US and the UK on the same rows, names the Indian and global firms in this space, and says what an engineer must relearn when moving between them.',
  tldr: {
    problem: 'An engineer who knows SEPA, IBAN and FINMA sits in an interview at an Indian bank or a global capability centre and is asked about UPI, IFSC, CRR and priority sector lending. Or the reverse. The concepts transfer; the names, numbers and cut-offs do not, and hard-coded assumptions from one market break in the next.',
    model: 'Every market answers the same questions: who supervises, how central-bank money moves (RTGS), how retail money moves instantly, how bulk payments move, how an account is addressed, how a customer is identified, how much is insured, how fast securities settle. Fill the same table for each market and the differences become data, not code.',
    hook: 'India’s distinctive features in one line: <b>one regulator that is also the central bank (RBI), a state-owned majority of banking, statutory pre-emptions (CRR, SLR, priority sector), and public digital rails (UPI, Aadhaar e-KYC, account aggregator) that run 24x7</b>.',
    facts: [
      { v: '₹5 lakh', l: 'deposit insurance per depositor per bank in India (DICGC, since 4 February 2020); US $250,000, EU €100,000, Switzerland CHF 100,000' },
      { v: '₹2 lakh', l: 'minimum amount for an RTGS payment in India; RTGS has run 24x7 since 14 December 2020, NEFT since 16 December 2019' },
      { v: 'T+1', l: 'India has settled all listed equities one day after trade since 27 January 2023; the US since 28 May 2024; the EU, UK and Switzerland plan 11 October 2027' }
    ]
  },
  intro: {
    what: 'Read this page as a translation table. If you know one market, find its column and read across. The general mechanics are on the sibling pages: <a href="bank-how-banks-work.html">how banks work</a>, <a href="bank-payments.html">payments</a>, <a href="bank-risk-capital.html">risk and capital</a>, <a href="bank-trade-lifecycle.html">trade lifecycle</a>, <a href="sanc-kyc-aml.html">KYC and AML</a>. The firm-level page is <a href="co-ubs.html">UBS in public facts</a>. First, the Indian number system: <b>1 lakh = 100,000</b>, <b>1 crore = 10,000,000</b>, so <b>₹1 lakh crore = ₹1 trillion</b> (10<sup>12</sup>).',
    analogy: { icon: '🔌', title: 'Same appliance, different sockets', text: 'A laptop works in every country, but the plug, the voltage and the wall socket differ. A payments or accounts system is the laptop. IFSC or IBAN, UPI or SEPA Instant, RBI or FINMA are the sockets. Good design keeps the adapter (a rule table per jurisdiction) separate from the appliance.' },
    steps: [
      { t: 'Regulators', d: '<b>India:</b> the Reserve Bank of India (RBI) is central bank, bank regulator and payment-system regulator in one. <b>Switzerland:</b> FINMA supervises; the Swiss National Bank (SNB) is the central bank. <b>EU:</b> the ECB directly supervises the significant banks of the banking union, national authorities the rest, and the EBA writes the common rulebook. <b>US:</b> the Federal Reserve, the OCC and the FDIC share the job with state regulators. <b>UK:</b> the PRA and the FCA.' },
      { t: 'Who the banks are in India', d: '<b>12 public sector banks</b> (majority owned by the government; State Bank of India is the largest bank in the country), <b>private sector banks</b> (HDFC Bank, ICICI Bank, Axis Bank, Kotak Mahindra Bank), <b>small finance banks</b>, <b>payments banks</b> (take deposits up to ₹2 lakh per customer, may not lend), <b>regional rural banks</b>, <b>co-operative banks</b> and <b>foreign banks</b> operating through branches or subsidiaries.' },
      { t: 'Statutory pre-emptions', d: 'An Indian bank cannot lend all its deposits. The <b>cash reserve ratio (CRR)</b>, 3% of net demand and time liabilities, sits at the RBI and earns nothing. The <b>statutory liquidity ratio (SLR)</b>, 18%, must be held in government securities and similar assets. And 40% of adjusted net bank credit must go to <b>priority sectors</b> such as agriculture and small business. Ratios as of December 2026; check the RBI before quoting.' },
      { t: 'Payment rails', d: 'India runs <b>UPI</b> (instant, mobile, by NPCI), <b>IMPS</b> (instant, account to account), <b>NEFT</b> (half-hourly batches), <b>RTGS</b> (high value, gross, final), <b>NACH</b> (bulk and recurring debits and credits) and <b>cheque truncation</b>. In November 2026 UPI processed 24.72 billion transactions worth ₹31.13 lakh crore. The counterparts are SEPA, SEPA Instant and T2 in the EU; FedNow, RTP, Fedwire and ACH in the US; SIC in Switzerland.' },
      { t: 'Identifiers and identity', d: 'Indian accounts are addressed by <b>account number + IFSC</b> (11 characters), or by a <b>VPA</b> such as <code>name@bank</code> on UPI. There is no IBAN. Customers are identified with <b>PAN</b> (tax number) and usually <b>Aadhaar e-KYC</b>; records go to the <b>central KYC registry</b>. Europe addresses by IBAN, the US by ABA routing number plus account number.' },
      { t: 'Securities', d: 'Indian shares are held in dematerialised form at two depositories, <b>NSDL</b> and <b>CDSL</b>, and settle at <b>T+1</b>, with an optional same-day (T+0) cycle in the largest stocks. The US is also T+1. Europe, the UK and Switzerland are still T+2 and plan to move together on 11 October 2027.' }
    ],
    widget: 'cmp-banking-intro',
    terms: [
      ['RBI', 'Reserve Bank of India: central bank, banking supervisor and regulator of payment systems.'],
      ['NPCI', 'National Payments Corporation of India: a not-for-profit company owned by banks that operates UPI, IMPS, NACH, RuPay and more. An operator, not a regulator.'],
      ['NDTL', 'Net demand and time liabilities: broadly a bank’s deposits and similar liabilities. The base for CRR and SLR.'],
      ['IFSC', 'Indian Financial System Code: 11 characters, four letters for the bank, a zero, six characters for the branch. Used by NEFT, RTGS and IMPS.'],
      ['VPA', 'Virtual payment address, the UPI alias (<code>name@handle</code>) that hides the account number.'],
      ['Aadhaar', 'The 12-digit resident identity number issued by UIDAI; allows electronic identity verification with consent.'],
      ['PSL', 'Priority sector lending: the mandated share of credit to agriculture, small enterprises, housing, education and weaker sections.'],
      ['GCC', 'Global capability centre: an in-house technology and operations centre of a foreign firm in India. A large employer category for banking engineers.']
    ]
  },
  visual: {
    title: 'Market switcher and Indian rail picker',
    caption: 'Pick two markets to read the same ten rows side by side. Then use the rail picker: set an amount and what matters, and see which Indian rail a bank would normally use and why. Ratios and limits are as of December 2026 and dated in the text; they change by regulator announcement.'
  },
  gotchas: [
    { trap: 'Calling NPCI the regulator', why: 'NPCI operates UPI, IMPS, NACH and RuPay and writes their procedural rules, but it is a company owned by banks. The regulator is the RBI under the Payment and Settlement Systems Act, 2007. RTGS and NEFT are operated by the RBI itself.', fix: 'Say “operated by NPCI, regulated by the RBI”. In a design, treat NPCI circulars and RBI directions as two separate rule sources with their own effective dates.' },
    { trap: 'Treating “the UPI limit” as one number', why: 'The general cap is ₹1 lakh per transaction, but NPCI sets higher limits by merchant category (₹5 lakh for several categories, and since September 2025 up to ₹10 lakh a day for some verified categories), and each bank can set lower limits of its own. Limits changed several times in 2024 to 2026.', fix: 'Keep limits in a table keyed by rail, category, bank and effective date. Read the current NPCI circular before quoting a number.' },
    { trap: 'Deposit insurance counted per account', why: 'DICGC covers ₹5 lakh <b>per depositor per bank</b>, principal and interest together, across all branches and account types held in the same capacity. Three accounts at one bank share one limit. The US FDIC rule differs again: $250,000 per depositor, per bank, <b>per ownership category</b>.', fix: 'Aggregate by depositor, capacity and bank before applying the limit, and keep the aggregation rule per jurisdiction.' },
    { trap: 'Assuming Aadhaar is mandatory for a bank account', why: 'Since the Supreme Court’s 2018 Aadhaar judgment a bank may not insist on Aadhaar for opening an account; it is required only for receiving government benefit transfers. PAN (or Form 60) is required. Aadhaar numbers are sensitive: they must be masked or held in a secured vault, not copied into every table.', fix: 'Model identity documents as a list of officially valid documents with a verification method. Store a reference token for Aadhaar, never the raw number in business tables.' },
    { trap: 'Hard-coding the settlement cycle', why: 'India is T+1 (with optional T+0), the US is T+1, Europe is T+2 until 11 October 2027. Holidays differ by market and, in India, can differ between the exchange and the banking system.', fix: 'Settlement date = function(market, instrument, trade date, rule effective on that date, market calendar). The code tab and a puzzle show it.' },
    { trap: 'Reading Indian numbers and years with Western habits', why: '₹12,34,56,789 is twelve crore, not a typo. Indian companies and banks report on an April to March financial year: FY2026 or FY26 ends on 31 March 2026. A “Q1 FY27” result covers April to June 2026.', fix: 'Format with an Indian locale (<code>en-IN</code>), store amounts as plain decimals with no grouping, and store period start and end dates rather than a label.' },
    { trap: 'Figures on this page go stale', why: 'CRR, SLR and the repo rate change at RBI policy meetings (the next is 3 to 5 February 2027). UPI volumes are published monthly by NPCI. Bank balance sheets are published quarterly. The deposit insurance limit is under review. The EU T+1 date and the Swiss capital rules are still future events.', fix: 'Refresh from the RBI press releases and current rates page, NPCI’s UPI product statistics, each bank’s quarterly investor release, DICGC, and ESMA’s T+1 page before quoting any number.' }
  ],
  scenarios: [
    { title: 'A salary file sent by RTGS is partly rejected', symptom: 'A corporate client uploads 4,000 salary payments. The bank routes all of them to RTGS because the client asked for “same day, final”. About 3,700 items are rejected.', cause: 'RTGS in India has a minimum of ₹2 lakh per payment. Most salaries are below it. RTGS is for individual high-value payments; bulk low-value credits belong on NEFT (half-hourly batches, any amount) or NACH credit.', fix: 'Choose the rail per payment from amount, urgency and type, not per file. Validate against the rail’s limits before submission and offer a fallback rail.', fixCode: `// per payment, not per file
Rail rail = amount.compareTo(RTGS_MIN) >= 0 && urgent ? Rail.RTGS : Rail.NEFT;`, lang: 'java' },
    { title: 'IBAN validation blocks Indian and US beneficiaries', symptom: 'A payments screen built for Europe is rolled out to an Indian operations team. Every domestic beneficiary fails validation with “invalid IBAN”.', cause: 'India and the US do not use IBAN. India addresses an account by account number plus IFSC; the US by ABA routing number plus account number. The screen assumed one global format.', fix: 'Make the account identifier a sealed type with one variant per scheme (IBAN, IFSC + account, ABA + account, UK sort code + account, VPA), each with its own validator. Pick the variant from the beneficiary bank’s country. See the code tab.' },
    { title: 'A reconciliation shows a one-day break on every European trade', symptom: 'A custody platform configured for India and the US books expected settlement one business day after trade. European equity trades settle a day later than expected and the cash forecast is wrong every morning.', cause: 'The settlement cycle was a global constant of 1. Europe, the UK and Switzerland are T+2 until 11 October 2027.', fix: 'Store the cycle per market with an effective date. Load the 11 October 2027 change now as a future-dated row so that trades dated on or after that day compute correctly without a release.' },
    { title: 'A liquidity report understates lendable funds', symptom: 'A treasury dashboard for an Indian bank shows less lendable money than the finance team’s figure after an RBI announcement.', cause: 'The CRR was cut in four steps of 25 basis points during late 2025, from 4% to 3%. The dashboard still used 4% because the ratio lived in code.', fix: 'Keep CRR and SLR in a dated parameter table fed from RBI notifications, compute on the reporting fortnight’s NDTL, and show the ratio and its effective date on the report.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'NPCI reported 24.72 billion UPI transactions worth ₹31.13 lakh crore for November 2026. What are the average ticket size in rupees and the average number of transactions per second?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // UPI, November 2026 (NPCI): 24.72 billion transactions worth Rs 31.13 lakh crore
        BigDecimal lakhCrore = new BigDecimal("1000000000000");   // 10^5 x 10^7 = 10^12
        BigDecimal value = new BigDecimal("31.13").multiply(lakhCrore);
        BigDecimal count = new BigDecimal("24.72").multiply(new BigDecimal("1000000000"));

        BigDecimal avgTicket = value.divide(count, 0, RoundingMode.HALF_UP);
        BigDecimal perSecond = count.divide(BigDecimal.valueOf(30L * 24 * 3600), 0, RoundingMode.HALF_UP);

        System.out.println(avgTicket + " " + perSecond);
    }
}`, options: ['1259 9537', '12593 954', '126 95370', '1259 824'], answer: 0, run: true, expect: '1259 9537', explain: '₹31.13 lakh crore = 31.13 × 10<sup>12</sup> rupees. Divided by 24.72 × 10<sup>9</sup> transactions that is about <b>₹1,259</b> each: UPI is a small-ticket rail. Over 30 days of 86,400 seconds it averages about <b>9,537 per second</b>, with peaks far above the average. High count, low value: the opposite profile to RTGS.' },
    { kind: 'predict', q: 'A bank has NDTL of ₹1,000 crore and adjusted net bank credit of ₹700 crore. With CRR 3%, SLR 18% and a priority sector target of 40%, what are CRR, SLR, the remainder after both, and the priority sector target, in ₹ crore?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        // Rupees crore. Ratios as of December 2026: CRR 3%, SLR 18% of NDTL.
        BigDecimal ndtl = new BigDecimal("1000");
        BigDecimal crr = ndtl.multiply(new BigDecimal("0.03"));
        BigDecimal slr = ndtl.multiply(new BigDecimal("0.18"));
        BigDecimal free = ndtl.subtract(crr).subtract(slr);

        // Priority sector target: 40% of adjusted net bank credit (ANBC)
        BigDecimal anbc = new BigDecimal("700");
        BigDecimal psl = anbc.multiply(new BigDecimal("0.40"));

        System.out.println(crr.setScale(0) + " " + slr.setScale(0) + " " + free.setScale(0) + " " + psl.setScale(0));
    }
}`, options: ['30 180 790 280', '30 180 790 316', '3 18 979 280', '30 180 820 400'], answer: 0, run: true, expect: '30 180 790 280', explain: 'CRR 3% × 1,000 = <b>30</b> (cash at the RBI, no interest). SLR 18% × 1,000 = <b>180</b> (government securities). That leaves <b>790</b> for lending and other uses. The priority sector target is measured on credit, not deposits: 40% × 700 = <b>280</b>.' },
    { kind: 'predict', q: 'The same code computes settlement dates from a rule table with effective dates. A trade on Friday 16 October 2026 in India and in the EU, and an EU trade on Friday 15 October 2027: what prints? (Weekends only; holidays ignored.)', code: `import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

public class Main {
    record CycleRule(String market, LocalDate effectiveFrom, int days) {}

    static final List<CycleRule> RULES = List.of(
            new CycleRule("IN", LocalDate.of(2023, 1, 27), 1),
            new CycleRule("US", LocalDate.of(2024, 5, 28), 1),
            new CycleRule("EU", LocalDate.of(2014, 10, 6), 2),
            new CycleRule("EU", LocalDate.of(2027, 10, 11), 1));

    static LocalDate settle(String market, LocalDate trade) {
        int days = RULES.stream()
                .filter(r -> r.market().equals(market) && !r.effectiveFrom().isAfter(trade))
                .reduce((x, y) -> y.effectiveFrom().isAfter(x.effectiveFrom()) ? y : x)
                .orElseThrow().days();
        LocalDate d = trade;
        while (days > 0) {                       // weekends only; real code also needs the market holiday calendar
            d = d.plusDays(1);
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY) days--;
        }
        return d;
    }

    public static void main(String[] a) {
        LocalDate fri2026 = LocalDate.of(2026, 10, 16);
        LocalDate fri2027 = LocalDate.of(2027, 10, 15);
        System.out.println(settle("IN", fri2026) + " " + settle("EU", fri2026) + " " + settle("EU", fri2027));
    }
}`, options: ['2026-10-19 2026-10-20 2027-10-18', '2026-10-17 2026-10-18 2027-10-16', '2026-10-19 2026-10-19 2027-10-18', '2026-10-19 2026-10-20 2027-10-19'], answer: 0, run: true, expect: '2026-10-19 2026-10-20 2027-10-18', explain: 'India is T+1: Friday to <b>Monday 19 October</b>. The EU in 2026 is T+2: <b>Tuesday 20 October</b>. From 11 October 2027 the EU rule with the later effective date applies, so the 2027 trade settles T+1 on <b>Monday 18 October</b>. No code changed, only data.' },
    { kind: 'concept', q: 'A depositor has ₹4 lakh in a savings account and a ₹3 lakh fixed deposit at Bank A, and ₹2 lakh at Bank B, all in her own name. Both banks fail. How much does DICGC insurance cover?', options: ['₹9 lakh', '₹7 lakh', '₹5 lakh', '₹10 lakh'], answer: 1, explain: 'The limit is ₹5 lakh per depositor per bank. Bank A: 4 + 3 = 7, capped at <b>5</b>. Bank B: <b>2</b>. Total <b>₹7 lakh</b>. The uninsured ₹2 lakh at Bank A becomes a claim in the liquidation.' },
    { kind: 'concept', q: 'A customer in India needs to pay ₹8 lakh to a property seller tonight at 23:00 and wants it final immediately. Which rail fits?', options: ['UPI', 'IMPS', 'RTGS', 'NACH'], answer: 2, explain: '₹8 lakh is above the general UPI cap (₹1 lakh) and the IMPS cap (₹5 lakh). <b>RTGS</b> takes any amount from ₹2 lakh, settles each payment individually and finally in central-bank money, and has run 24x7 since 14 December 2020. NEFT would also work but settles in half-hourly batches.' },
    { kind: 'concept', q: 'Which statement about an IFSC is correct?', options: ['It is 9 digits printed on cheques', 'It is 11 characters: 4 letters for the bank, a zero, then 6 characters for the branch', 'It is the Indian form of IBAN and includes the account number', 'It identifies a UPI user'], answer: 1, explain: 'IFSC identifies a bank branch for NEFT, RTGS and IMPS; the account number is sent separately. The 9-digit code on cheques is the <b>MICR</b> code. A UPI user is identified by a <b>VPA</b>.' },
    { kind: 'concept', q: 'Who directly supervises a large bank headquartered in Frankfurt, a national bank in New York and a private sector bank in Mumbai?', options: ['EBA, SEC, SEBI', 'ECB, OCC, RBI', 'Bundesbank, FDIC, NPCI', 'ECB, Federal Reserve only, Ministry of Finance'], answer: 1, explain: 'Significant euro-area banks are supervised directly by the <b>ECB</b> under the Single Supervisory Mechanism. Nationally chartered US banks are supervised by the <b>OCC</b> (their holding companies by the Federal Reserve). Indian banks are supervised by the <b>RBI</b>.' },
    { kind: 'scenario', q: 'You are moving from a Swiss wealth platform to an Indian private bank’s wealth team. Which assumption must you drop first?', options: ['Money is stored as a decimal', 'Client suitability must be checked', 'Securities are held in the bank’s own omnibus account and settle T+2', 'Trades need an audit trail'], answer: 2, explain: 'In India each investor’s holdings sit in a <b>demat account in the investor’s own name</b> at NSDL or CDSL, identified by a client ID, and equities settle <b>T+1</b>. Products are also shaped by SEBI categories (portfolio management services, alternative investment funds, registered investment advisers). The other three hold everywhere.' }
  ],
  interview: [
    { q: 'Compare bank regulation in India, Switzerland, the EU and the US in one minute.', a: '<ul><li><b>India:</b> one authority, the RBI, is central bank, prudential supervisor and payment-system regulator (Banking Regulation Act, 1949; RBI Act, 1934). Securities are under SEBI, insurance under IRDAI.</li><li><b>Switzerland:</b> FINMA supervises banks and is the resolution authority; the SNB runs monetary policy and oversees systemically important infrastructure. Large banks fall under the too-big-to-fail regime (see <a href="co-ubs.html">UBS</a>).</li><li><b>EU:</b> the ECB supervises significant banks in the banking union with national authorities; the EBA writes technical standards; the Single Resolution Board handles resolution. Rules come as EU regulations and directives (CRR/CRD).</li><li><b>US:</b> several agencies by charter: the OCC for national banks, the Federal Reserve for holding companies and state member banks, the FDIC for deposit insurance and state non-member banks, plus state regulators and the CFPB for consumer protection.</li></ul><p>All apply Basel III, with local add-ons. India’s minimum total capital ratio is 9% of risk-weighted assets against the Basel 8%, plus a 2.5% conservation buffer.</p>', lvl: 'core' },
    { q: 'What are CRR and SLR, and what do they do to a bank’s balance sheet?', a: '<p><b>CRR</b> is the share of net demand and time liabilities a bank must keep as cash with the RBI. It earns no interest. It was reduced from 4% to 3% in four steps in late 2025 and was 3% in December 2026. <b>SLR</b> is the share that must be held in approved liquid assets, mainly government securities: 18%. Example: on ₹1,000 crore of NDTL, ₹30 crore sits idle at the RBI and ₹180 crore is in government bonds, leaving ₹790 crore. The RBI uses CRR to add or drain liquidity; SLR also secures a buyer for government debt. Do not confuse SLR with the Basel liquidity coverage ratio, which Indian banks must meet as well.</p>', fu: 'Other markets: the euro area has a 1% minimum reserve; the US has had 0% since March 2020. Why does a positive ratio act like a tax on deposits?', lvl: 'core' },
    { q: 'Explain how a UPI payment works, at principle level.', a: '<ol><li>The payer opens an app (a third-party app or a bank app), enters or scans the payee’s <b>VPA</b> or QR code and an amount.</li><li>The app’s sponsoring bank (the payment service provider) sends the request to the <b>NPCI switch</b>.</li><li>NPCI resolves the VPA to the payee’s bank and account and asks the payer’s bank to debit. The payer authorises with a <b>UPI PIN</b> on a registered device: two factors, device plus PIN.</li><li>The payer’s bank debits, the payee’s bank credits, both customers are notified within seconds.</li><li>Banks settle with each other later, on a <b>net basis in several cycles a day</b> in central-bank money.</li></ol><p>Design points to mention: every leg has a unique transaction reference for idempotency; timeouts leave payments in a pending state that is resolved by status check and by reconciliation with settlement files; the customer is instant, the interbank settlement is deferred. Compare with <a href="bank-payments.html">instant payments in general</a>.</p>', fu: 'What happens when the payer is debited but the payee’s bank times out?', lvl: 'deep' },
    { q: 'UPI, IMPS, NEFT, RTGS, NACH: which would you use when?', a: '<ul><li><b>UPI:</b> instant, 24x7, mobile, alias-based. Person-to-person and merchant payments; general cap ₹1 lakh with higher category limits.</li><li><b>IMPS:</b> instant, 24x7, account number + IFSC (or mobile number + MMID). Up to ₹5 lakh per transaction.</li><li><b>NEFT:</b> any amount, settled in half-hourly batches, 24x7 since 16 December 2019. Good for bulk and non-urgent transfers.</li><li><b>RTGS:</b> ₹2 lakh and above, each payment settled individually and finally, 24x7 since 14 December 2020.</li><li><b>NACH:</b> bulk and recurring: salaries, dividends, loan instalments, investment plans, on a mandate.</li><li><b>Cheque truncation:</b> the cheque image travels, not the paper; since October 2025 clearing has been moving from batches to continuous clearing during the day.</li></ul><p>Counterparts: SEPA Instant / FedNow and RTP / Swiss SIC instant payments for instant; T2 / Fedwire / SIC for gross settlement; SEPA Credit Transfer and Direct Debit / ACH for bulk.</p>', lvl: 'core' },
    { q: 'What is priority sector lending and why does it matter for systems?', a: '<p>The RBI requires commercial banks to direct <b>40% of adjusted net bank credit</b> to priority sectors: agriculture, micro, small and medium enterprises, export credit, education, housing, social infrastructure, renewable energy and others, with sub-targets (for example for agriculture and weaker sections). Small finance banks have a higher target, 60% under the revised directions effective 1 April 2025. A bank that falls short must place the shortfall in low-yield funds such as the Rural Infrastructure Development Fund, or buy <b>priority sector lending certificates</b> from banks with a surplus.</p><p>For systems: every loan needs a PSL classification at origination, derived from borrower type, purpose, amount and location, kept under audit, and reported quarterly. Classification rules change by RBI direction, so they belong in dated rule tables.</p>', fu: 'How would you reclassify a loan book when the eligibility limit for a category changes?', lvl: 'deep' },
    { q: 'How would you design one payments service for several countries?', a: '<p>Separate what is universal from what is local.</p><ul><li><b>Universal core:</b> a payment order with amount (decimal, currency), debtor, creditor, purpose, an idempotency key, and a state machine (received, validated, screened, submitted, settled, returned). See <a href="bank-payments.html">payments</a>.</li><li><b>Local adapters:</b> one per rail (UPI, NEFT, RTGS, SEPA, FedNow, SIC) translating to its message format (ISO 20022 variants or proprietary), with its limits, cut-offs and return codes.</li><li><b>Rule tables:</b> limits, operating hours, holidays, reserve and insurance parameters keyed by jurisdiction and effective date.</li><li><b>Identifier types:</b> IBAN, IFSC + account, ABA + account, sort code + account, VPA as distinct types with their own validators.</li><li><b>Cross-cutting:</b> <a href="sanc-screening.html">sanctions screening</a> before release, data-location rules per country (India requires payment system data to be stored in India), and reconciliation against each rail’s settlement report.</li></ul>', fu: 'Where do you put rail selection: in the client, the orchestration layer or the adapter?', lvl: 'deep' },
    { q: 'How does KYC differ between India and other markets?', a: '<ul><li><b>India:</b> the Prevention of Money Laundering Act, 2002 and the RBI’s KYC directions. PAN is the tax identifier. <b>Aadhaar e-KYC</b> lets a customer prove identity electronically with consent (OTP or biometric). The <b>video-based customer identification process</b>, allowed since January 2020, replaces a branch visit. Records are uploaded to the <b>central KYC registry</b> and reused with a 14-digit KYC identifier.</li><li><b>Switzerland:</b> the Anti-Money Laundering Act and the banks’ due-diligence agreement (CDB 20); identification of the contracting party and declaration of the beneficial owner; online and video identification are permitted by FINMA.</li><li><b>EU:</b> national laws implementing the AML directives; a single AML Regulation applies from 10 July 2027 and a new EU authority, AMLA, is being set up in Frankfurt.</li><li><b>US:</b> the Bank Secrecy Act and the customer identification programme rule; identification by Social Security or taxpayer number; a customer due diligence rule for beneficial owners of companies.</li></ul><p>The process is the same everywhere: identify, verify, understand the purpose, risk-rate, screen, review periodically. See <a href="sanc-kyc-aml.html">KYC and AML</a>.</p>', lvl: 'core' },
    { q: 'India and the US are T+1, Europe moves in October 2027. What changes in systems when a market shortens its cycle?', a: '<p>One day less means everything between trade and settlement must finish on trade date: allocation, confirmation and affirmation, settlement instruction, securities lending recalls, and FX for foreign investors. Batch jobs that ran “overnight on T+1” no longer fit. Typical changes: real-time allocation and matching, earlier cut-offs, automated standing settlement instructions, intraday reconciliation, and funding forecasts moved a day earlier. Cross-border investors feel the FX gap most: an investor in another time zone has hours, not a day, to buy the currency.</p><p>India completed its move on 27 January 2023 and added an optional T+0 cycle, started in March 2024 and extended to the 500 largest stocks from January 2025. The EU legislated its date in Regulation (EU) 2025/2075; the UK and Switzerland aligned on the same day. Mechanics: <a href="bank-trade-lifecycle.html">trade lifecycle</a>.</p>', fu: 'Which reconciliation becomes intraday that used to be overnight?', lvl: 'deep' },
    { q: 'Describe the Indian banking landscape and its largest banks.', a: '<p>Deposits and advances at 31 March 2026 (end of FY2026), from each bank’s results as reported in the press; ₹1 lakh crore is ₹1 trillion, roughly USD 10.5bn at the rate ICICI Bank used in its own release:</p><ul><li><b>State Bank of India</b> (public sector, the largest): deposits about ₹59.8 lakh crore, advances about ₹49.3 lakh crore.</li><li><b>HDFC Bank</b> (largest private bank, merged with its parent HDFC Ltd in July 2023): deposits about ₹31.1 lakh crore, gross advances about ₹29.6 lakh crore.</li><li><b>ICICI Bank:</b> deposits about ₹17.9 lakh crore, loans about ₹15.5 lakh crore.</li><li><b>Axis Bank:</b> deposits about ₹13.4 lakh crore, advances about ₹12.4 lakh crore.</li><li><b>Kotak Mahindra Bank:</b> deposits about ₹5.7 lakh crore, net advances about ₹5.0 lakh crore.</li></ul><p>The RBI designates SBI, HDFC Bank and ICICI Bank as domestic systemically important banks, with extra CET1 of 0.80%, 0.40% and 0.20% of risk-weighted assets (2025 list). Core banking platforms publicly associated with Indian banks include Finacle (Infosys), TCS BaNCS and Oracle Flexcube.</p>', lvl: 'core' },
    { q: 'Who are UBS’s global peers, and where could someone with this experience work?', a: '<ul><li><b>Morgan Stanley Wealth Management:</b> the closest in scale; US adviser-led model plus self-directed and workplace channels.</li><li><b>JPMorgan Chase:</b> the largest US bank; private bank inside a full universal bank with a very large balance sheet.</li><li><b>Goldman Sachs:</b> investment-bank-led; private wealth focused on the ultra-wealthy.</li><li><b>Bank of America (Merrill):</b> large US adviser network attached to a retail bank.</li><li><b>HSBC:</b> Asia-centred wealth and private banking, with Hong Kong as the hub.</li><li><b>Julius Baer:</b> Swiss pure-play wealth manager with no investment bank; <b>Pictet</b> and <b>Lombard Odier</b>: privately held Swiss houses.</li><li><b>India:</b> wealth firms such as 360 ONE and Nuvama, and bank-owned units such as Kotak Private, ICICI Bank Private Banking and HDFC Bank’s wealth business. Products follow SEBI categories: registered investment advisers, portfolio management services (minimum ₹50 lakh) and alternative investment funds (minimum ₹1 crore, categories I to III).</li><li><b>Global capability centres:</b> most large foreign banks, UBS included, publicly run technology and operations centres in Indian cities such as Pune, Hyderabad, Bengaluru, Mumbai and Chennai. Their work is the home market’s domain (SEPA, Fedwire, MiFID, Basel) done from India.</li></ul><p>To learn when moving: the local rails and identifiers, the regulator’s reporting, the product wrappers, and the calendar. Mechanics of advice and lending are on <a href="bank-wealth-management.html">wealth management</a>.</p>', lvl: 'core' },
    { q: 'What are the account aggregator framework and the digital rupee?', a: '<p><b>Account aggregator:</b> an RBI-licensed type of non-bank company that moves a customer’s financial data from <b>financial information providers</b> (banks, mutual funds, insurers, tax systems) to <b>financial information users</b> (lenders, advisers) with the customer’s explicit, revocable, time-limited consent. The aggregator cannot read the data; it is encrypted end to end. It turns “upload six months of statements” into an API call and is India’s consent-based form of open banking. Europe reaches a similar goal through PSD2 access rights.</p><p><b>Digital rupee (e₹):</b> the RBI’s central bank digital currency, in pilot since late 2022 in a wholesale and a retail form. It is a direct claim on the RBI, like cash, held in a wallet provided by a bank. UPI, by contrast, moves commercial bank deposits. At principle level: a different liability on a different ledger, with its own reconciliation.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><p>Public sources, read in December 2026. Each number carries its date in the text. Refresh before quoting.</p><ul><li><a href="https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=64116" target="_blank" rel="noopener">RBI Monetary Policy Committee resolution, 2 to 4 December 2026</a> and <a href="https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13160" target="_blank" rel="noopener">RBI CRR and SLR Directions, 2025</a>: repo rate 6.00%; CRR 3% and SLR 18% (ratios confirmed from secondary rate tables, check the RBI current rates page).</li><li><a href="https://inc42.com/buzz/upi-transactions-fall-2-9-mom-to-24-72-bn-in-november/" target="_blank" rel="noopener">Inc42</a> and <a href="https://entrackr.com/news/upi-daily-average-transaction-volume-rises-to-824-mn-despite-monthly-decline-in-november-12855325" target="_blank" rel="noopener">Entrackr</a> on NPCI data: UPI volume and value, November 2026.</li><li><a href="https://website.rbi.org.in/web/rbi/-/press-releases/rbi-releases-2025-list-of-domestic-systemically-important-banks-d-sibs-" target="_blank" rel="noopener">RBI 2025 list of domestic systemically important banks</a>.</li><li><a href="https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12799" target="_blank" rel="noopener">RBI Master Directions on priority sector lending, 2025</a> (effective 1 April 2025).</li><li><a href="https://www.kotakneo.com/news/market-news/sbi-q4-results-fy26-profit-80000-crore/" target="_blank" rel="noopener">SBI FY2026 results coverage</a>; <a href="https://www.businesstoday.in/amp/markets/stocks/story/hdfc-bank-q4-update-deposits-grow-15-advances-up-12-yoy-heres-results-preview-524045-2026-04-04" target="_blank" rel="noopener">HDFC Bank Q4 FY2026 update</a>; <a href="https://nsearchives.nseindia.com/corporate/ICICI2022_24042026135323_NSEBSE_24042026.pdf" target="_blank" rel="noopener">ICICI Bank Q4 FY2026 release</a>; <a href="https://www.5paisa.com/news/bank-stocks-dropped-following-q4-updates-kotak-indusind-top-losers" target="_blank" rel="noopener">Axis Bank Q4 FY2026 update</a>; <a href="https://www.outlookbusiness.com/corporate/kotak-mahindra-bank-q4-profit-rises-10-ceo-flags-valuation-concerns-for-staying-out-of-idbi" target="_blank" rel="noopener">Kotak Mahindra Bank Q4 FY2026</a>: deposits and advances at 31 March 2026.</li><li><a href="https://dicgc.org.in/sites/default/files/2026-05/safety-net-dicgc-newsletter-issue-5.pdf" target="_blank" rel="noopener">DICGC newsletter, 2026</a>: deposit insurance limit and framework.</li><li><a href="https://www.sebi.gov.in/sebi_data/meetingfiles/dec-2024/1735625879400_2.pdf" target="_blank" rel="noopener">SEBI on the optional T+0 cycle (December 2024)</a> and <a href="https://www.nseindia.com/static/products-services/t0-settlement-cycle" target="_blank" rel="noopener">NSE T+0 page</a>.</li><li><a href="https://esma.europa.eu/press-news/esma-news/one-year-go-t1-settlement-regulatory-framework-complete-now-lets-make-it" target="_blank" rel="noopener">ESMA: one year to go for T+1</a>, <a href="https://www.fca.org.uk/markets/about-t1-settlement" target="_blank" rel="noopener">FCA on T+1</a> and <a href="https://www.six-group.com/en/products-services/securities-services/site/lp/tplusone.html" target="_blank" rel="noopener">SIX on T+1</a>: 11 October 2027.</li><li><a href="https://frbservices.org/news/press-releases/090525-fednow-transaction-limit-increase" target="_blank" rel="noopener">Federal Reserve Financial Services on the FedNow limit</a> (USD 10 million from November 2025); <a href="https://www.six-group.com/en/products-services/banking-services/billing-and-payments/instant-payments.html" target="_blank" rel="noopener">SIX on Swiss instant payments</a> (since 20 August 2024); <a href="https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html" target="_blank" rel="noopener">ECB on the Instant Payments Regulation</a> (9 October 2025).</li><li><a href="https://www.business-standard.com/finance/personal-finance/upi-s-new-high-value-transaction-limits-kick-in-today-here-s-what-changes-125091600694_1.html" target="_blank" rel="noopener">Business Standard on UPI category limits (September 2025)</a>; <a href="https://www.angelone.in/news/market-updates/government-rules-out-psu-bank-mergers-for-now-says-mos-pankaj-chaudhary" target="_blank" rel="noopener">Angel One on public sector bank count and merger status (2026)</a>.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Rules by jurisdiction and effective date (SQL)', lang: 'sql', code: `-- One table holds every number that differs by country and changes by announcement.
create table jurisdiction_rule (
  jurisdiction   text    not null,        -- 'IN', 'CH', 'EU', 'US', 'GB'
  rule_code      text    not null,        -- 'SETTLEMENT_CYCLE_DAYS', 'DEPOSIT_INSURANCE_LIMIT', 'CRR_PCT', ...
  effective_from date    not null,
  value_num      numeric(20,4) not null,
  currency       char(3),
  source         text    not null,
  primary key (jurisdiction, rule_code, effective_from)
);

insert into jurisdiction_rule values
 ('IN','SETTLEMENT_CYCLE_DAYS','2023-01-27', 1, null,'SEBI: T+1 for all listed equities'),
 ('US','SETTLEMENT_CYCLE_DAYS','2024-05-28', 1, null,'SEC rule 15c6-1'),
 ('EU','SETTLEMENT_CYCLE_DAYS','2014-10-06', 2, null,'CSDR'),
 ('EU','SETTLEMENT_CYCLE_DAYS','2027-10-11', 1, null,'Regulation (EU) 2025/2075'),   -- future-dated today
 ('IN','DEPOSIT_INSURANCE_LIMIT','2020-02-04', 500000,'INR','DICGC'),
 ('US','DEPOSIT_INSURANCE_LIMIT','2008-10-03', 250000,'USD','FDIC'),
 ('EU','DEPOSIT_INSURANCE_LIMIT','2010-12-31', 100000,'EUR','DGS Directive'),
 ('CH','DEPOSIT_INSURANCE_LIMIT','2008-12-20', 100000,'CHF','esisuisse'),
 ('IN','RTGS_MIN_AMOUNT','2020-12-14', 200000,'INR','RBI RTGS'),
 ('IN','CRR_PCT','2025-11-29', 3.00, null,'RBI: last step of the 2025 cut; verify date'),
 ('IN','SLR_PCT','2020-04-11', 18.00, null,'RBI');

-- the rule that applies on a given business date
create function rule_on(j text, code text, d date) returns numeric language sql stable as $$
  select value_num from jurisdiction_rule
  where  jurisdiction = j and rule_code = code and effective_from <= d
  order  by effective_from desc limit 1
$$;

select rule_on('EU','SETTLEMENT_CYCLE_DAYS', date '2026-10-16') as eu_2026,   -- 2
       rule_on('EU','SETTLEMENT_CYCLE_DAYS', date '2027-10-15') as eu_2027,   -- 1
       rule_on('IN','CRR_PCT', current_date)                    as crr_today;`, note: 'A future-dated row is how a system is ready for 11 October 2027 without a release on the day. The effective dates of older rows are shown for shape; verify each against its source before using this as reference data.' },
    { title: 'Account identifiers as a sealed type (Java)', lang: 'java', code: `import java.math.BigInteger;

// One variant per addressing scheme. A beneficiary has exactly one of them.
sealed interface AccountId permits Iban, IfscAccount, AbaAccount, SortCodeAccount, Vpa {
    boolean isWellFormed();
}

record Iban(String value) implements AccountId {                 // EU, CH, UK cross-border
    public boolean isWellFormed() {
        String s = value.replace(" ", "").toUpperCase();
        if (!s.matches("[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}")) return false;
        StringBuilder n = new StringBuilder();
        for (char c : (s.substring(4) + s.substring(0, 4)).toCharArray())
            n.append(Character.isLetter(c) ? String.valueOf(c - 'A' + 10) : String.valueOf(c));
        return new BigInteger(n.toString()).mod(BigInteger.valueOf(97)).intValue() == 1;
    }
}

record IfscAccount(String ifsc, String accountNumber) implements AccountId {   // India: NEFT, RTGS, IMPS
    public boolean isWellFormed() {
        return ifsc.matches("[A-Z]{4}0[A-Z0-9]{6}") && accountNumber.matches("[0-9A-Z]{6,34}");
    }
}

record AbaAccount(String routing, String accountNumber) implements AccountId { // US: Fedwire, ACH
    public boolean isWellFormed() {
        if (!routing.matches("[0-9]{9}")) return false;
        int[] w = {3, 7, 1, 3, 7, 1, 3, 7, 1};
        int sum = 0;
        for (int i = 0; i < 9; i++) sum += w[i] * (routing.charAt(i) - '0');
        return sum % 10 == 0;                                    // ABA checksum
    }
}

record SortCodeAccount(String sortCode, String accountNumber) implements AccountId { // UK domestic
    public boolean isWellFormed() { return sortCode.matches("[0-9]{6}") && accountNumber.matches("[0-9]{8}"); }
}

record Vpa(String value) implements AccountId {                  // India: UPI alias
    public boolean isWellFormed() { return value.matches("[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}"); }
}`, note: 'Well-formed is not the same as existing. Each scheme then has its own existence check: a verification-of-payee service in the euro area, a name lookup on UPI, account validation services elsewhere.' },
    { title: 'Rail selection as a strategy per market (Java)', lang: 'java', code: `import java.math.BigDecimal;

enum Urgency { INSTANT, SAME_DAY, SCHEDULED }
enum Kind { SINGLE, BULK, RECURRING }
record PaymentRequest(String market, BigDecimal amount, Urgency urgency, Kind kind) {}

sealed interface RailSelector permits IndiaRails, EuroRails {
    String select(PaymentRequest p);
}

/** India, limits as of December 2026. In production they come from a dated rule table. */
record IndiaRails(BigDecimal upiCap, BigDecimal impsCap, BigDecimal rtgsMin) implements RailSelector {
    public String select(PaymentRequest p) {
        if (p.kind() == Kind.RECURRING) return "NACH";
        if (p.kind() == Kind.BULK) return "NEFT";
        if (p.urgency() == Urgency.INSTANT) {
            if (p.amount().compareTo(upiCap) <= 0) return "UPI";
            if (p.amount().compareTo(impsCap) <= 0) return "IMPS";
            return "RTGS";                                   // 24x7, any amount from the minimum
        }
        return p.amount().compareTo(rtgsMin) >= 0 && p.urgency() == Urgency.SAME_DAY ? "RTGS" : "NEFT";
    }
}

record EuroRails() implements RailSelector {
    public String select(PaymentRequest p) {
        if (p.kind() == Kind.RECURRING) return "SEPA Direct Debit";
        if (p.urgency() == Urgency.INSTANT && p.kind() == Kind.SINGLE) return "SEPA Instant";
        return "SEPA Credit Transfer";                       // T2 for large-value interbank payments
    }
}

// new IndiaRails(new BigDecimal("100000"), new BigDecimal("500000"), new BigDecimal("200000"))
//     .select(new PaymentRequest("IN", new BigDecimal("800000"), Urgency.INSTANT, Kind.SINGLE))  -> "RTGS"`, note: 'The orchestration layer asks the market’s selector; the core payment state machine never names a rail. Adding a market is a new record, not a new branch in every method.' }
  ]
});
