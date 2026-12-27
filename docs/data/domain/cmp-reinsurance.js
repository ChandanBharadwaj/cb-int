IA.register({
  track: 'domain',
  slug: 'cmp-reinsurance',
  title: 'Reinsurance: India & global peers compared',
  tagline: 'The contracts are the same everywhere: quota share, surplus, excess of loss. What changes by country is <b>who may take the risk, in which order, under which capital test and which accounting standard</b>. India adds two rules found almost nowhere else: an <b>obligatory cession</b> to GIC Re and an <b>order of preference</b> for the rest.',
  tldr: {
    problem: 'A treaty system built for one market fails quietly in another. It offers an Indian risk to a foreign reinsurer first and breaks the order of preference. It forgets the 4% that must go to GIC Re. It treats a Bermudian reinsurer of a US cedent as if no collateral rule existed. It closes the books in December when the Indian year ends in March.',
    model: 'Compare markets on the same rows. <b>Supervisor and law</b>. <b>Capital test</b>: SST in Switzerland, Solvency II in the EU, Solvency UK, risk-based capital (RBC) per state in the US, BSCR in Bermuda, a factor-based solvency margin in India. <b>Who may reinsure</b>: free choice in most markets, collateral rules in the US, a statutory cession and a preference order in India. <b>Accounting</b>: IFRS 17, US GAAP and statutory, Ind AS 117 arriving in India. Then place the named peers on that map.',
    hook: 'India in one line: <b>4% to GIC Re by law</b>, then offer the rest in order: Indian reinsurers, branches and qualifying GIFT City offices, other GIFT City offices, cross-border reinsurers.',
    facts: [
      { v: '4%', l: 'obligatory cession of each Indian general insurance policy to GIC Re for FY2026-27 (IRDAI notification, April 2026)' },
      { v: '99.5% VaR vs 99% ES', l: 'Solvency II calibrates capital to a 1-in-200-year loss; the Swiss Solvency Test to the average of the worst 1% of years' },
      { v: '1.5', l: 'minimum solvency ratio (150%) IRDAI requires of Indian insurers under the current factor-based rules' }
    ]
  },
  intro: {
    what: 'This page puts the reinsurance business of Switzerland, the EU, the UK, the US, Bermuda and India side by side, and names the companies in each. It assumes the general pages: <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a> and <a href="re-treaty-types.html">Treaty types</a>. The company profile it pairs with is <a href="co-swiss-re.html">Swiss Re: the firm in public facts</a>. All figures carry their period and come from public sources listed at the end.',
    analogy: { icon: '🛂', title: 'Same cargo, different customs', text: 'A container holds the same goods in every port. What differs is the customs procedure: which papers, which duties, who must be offered the goods first. A treaty is the container. The regulator of the cedent’s country is the customs office.' },
    steps: [
      { t: 'The global reinsurers', d: 'A few groups write most of the world’s reinsurance: Munich Re, Swiss Re, Hannover Re and SCOR in Europe, Berkshire Hathaway and RGA in the US, Everest, RenaissanceRe and other Bermuda-based groups, the Lloyd’s market in London, China Re and GIC Re in Asia.' },
      { t: 'Home regulation follows the reinsurer', d: 'Each group is supervised where it is based: FINMA, BaFin, ACPR, the PRA, US state regulators, the Bermuda Monetary Authority (BMA), IRDAI. The home regime sets its capital test and reporting.' },
      { t: 'Host regulation follows the cedent', d: 'The cedent’s country decides whether a cession counts. The US asks unlicensed reinsurers for collateral unless they qualify. India ranks reinsurers in an order of preference. The EU treats reinsurers from “equivalent” countries like its own.' },
      { t: 'India: one national reinsurer plus branches', d: '<b>GIC Re</b> is the state-owned national reinsurer. Since 2017 global reinsurers have run <b>Foreign Reinsurance Branches (FRBs)</b> in India. Offices in GIFT City (<b>IIOs</b>) and <b>cross-border reinsurers (CBRs)</b> complete the market. Two private Indian reinsurers were licensed in 2025 and 2026.' },
      { t: 'India: two placement rules', d: 'First, a percentage of every general insurance policy must be ceded to GIC Re: the <b>obligatory cession</b>, 4% for FY2026-27. Second, the remaining reinsurance must be offered following an <b>order of preference</b> in four categories.' },
      { t: 'What an engineer relearns', d: 'Per market: the regulatory returns, the cession rules as code, the fiscal calendar and currency, and the accounting standard that defines revenue and reserves.' }
    ],
    widget: 'cmp-reinsurance-intro',
    terms: [
      ['obligatory cession', 'A share of every policy that Indian general insurers must cede to GIC Re under section 101A of the Insurance Act, 1938. The rate is set by IRDAI each year.'],
      ['order of preference', 'The sequence in which an Indian cedent must offer its reinsurance: Indian reinsurers first, cross-border reinsurers last.'],
      ['FRB', 'Foreign Reinsurance Branch: a branch of a foreign reinsurer licensed by IRDAI to write reinsurance in India. Lloyd’s India has its own category.'],
      ['IIO', 'IFSC Insurance Office: an insurer or reinsurer’s office in GIFT City, the International Financial Services Centre in Gujarat, regulated by IFSCA.'],
      ['CBR', 'Cross-border reinsurer: a foreign reinsurer with no presence in India that accepts Indian business from abroad. It needs a filing reference number from IRDAI.'],
      ['SST / SCR / RBC / BSCR', 'Capital tests of Switzerland, the EU (solvency capital requirement), the US (risk-based capital) and Bermuda (Bermuda solvency capital requirement).'],
      ['credit for reinsurance', 'US rule that decides whether a cedent may reduce its reserves for ceded business. It depends on the reinsurer’s status or on collateral.'],
      ['crore / lakh', 'Indian number units: 1 lakh = 100 000, 1 crore = 10 000 000. INR 44 000 crore = INR 440 billion.']
    ]
  },
  visual: {
    title: 'Regime switcher and Indian cession calculator',
    caption: 'Top: pick a market and read the same eight rows for each. Bottom: set an Indian risk and move the sliders. The bar shows the 4% obligatory cession to GIC Re, the cedent’s retention, and how the rest fills the four categories in order. Lower the appetite of categories 1 and 2 and watch the risk move to cross-border reinsurers.'
  },
  gotchas: [
    { trap: 'Hard-coding the obligatory cession rate', why: 'The rate is set by notification for each financial year. It was 20% two decades ago, came down in steps to 5%, and has been 4% since FY2022-23. The notification also sets conditions: for FY2026-27 it applies to policies attaching from 1 April 2026 to 31 March 2027, excludes terrorism and nuclear pool premiums, and since a June 2026 amendment must be placed with GIC Re alone.', fix: 'Keep the rate in a table keyed by jurisdiction, line and <b>policy attachment date</b>, with the notification reference. A policy written in March keeps the old year’s rate for its whole term.' },
    { trap: 'Offering Indian risk to the best-priced foreign reinsurer first', why: 'Under the IRDAI reinsurance regulations (as amended in August 2023) a cedent must offer participation in order: (1) Indian reinsurers, (2) FRBs and IIOs that invest all their retained premium in India, (3) other IIOs, (4) other Indian insurers for per-risk facultative business, and cross-border reinsurers. Skipping a category is a regulatory breach even if the price was better.', fix: 'Record every offer and response per category with a timestamp. A placement is valid only if each higher category was offered the terms and declined or took its share. IRDAI proposed further amendments in June 2026, so check the current text.' },
    { trap: 'Mixing the Indian fiscal year with the calendar year', why: 'Indian insurers report from 1 April to 31 March. FY2025-26 ends on 31 March 2026. Most Indian treaties renew on 1 April, the same date as Japan. A European reinsurer reports the same treaty in a calendar year.', fix: 'Store dates, never “year” as an integer. Derive the fiscal year per reporting entity from a calendar table. Label every figure, for example “FY2025-26 (to 31 March 2026)”.' },
    { trap: 'Reading INR amounts with western grouping', why: 'Indian reports use lakh and crore and group digits as 3,36,000 crore. GIC Re’s gross premium of INR 44,006.74 crore is INR 440.07 billion. A parser that assumes thousands separators every three digits rejects or misreads the file.', fix: 'Parse amounts as plain decimals with an explicit unit column (INR, INR_LAKH, INR_CRORE). Convert once, at the boundary, with BigDecimal.' },
    { trap: 'Assuming a reinsurer licensed “somewhere” is good everywhere', why: 'In the US a cedent gets credit for reinsurance only if the reinsurer is licensed or accredited in its state, is a certified or <b>reciprocal jurisdiction</b> reinsurer, or posts collateral. In India a cross-border reinsurer needs a filing reference number and a minimum rating. In the EU a third-country reinsurer is treated like a local one only if its home regime is equivalent.', fix: 'Model reinsurer eligibility per cedent jurisdiction and date: status, rating, collateral required, registration number, expiry. Check it at binding and again at each accounting period.' },
    { trap: 'Comparing size across IFRS 17 and non-IFRS 17 reporters', why: 'IFRS 17 “insurance revenue” excludes investment components and is recognised as service is provided. Gross premiums written under US GAAP are a different quantity. AM Best therefore publishes two rankings since the 2024 edition.', fix: 'Compare within one list, or say which measure you use. “Second among IFRS 17 reporters on 2025 revenue” is a correct sentence. “Second largest” without a basis is not.' },
    { trap: 'Quoting these figures a year later', why: 'Premiums, ranks, licence counts and rules on this page are as of December 2026. Indian regulation in particular changed in 2023, 2025 and 2026.', fix: 'Refresh from IRDAI notifications and the Handbook on Indian Insurance Statistics, GIC Re’s quarterly results, the AM Best and S&P rankings published each August and September, and each group’s annual report.' }
  ],
  scenarios: [
    { title: 'Placement audit finds a category was skipped', symptom: 'An Indian insurer’s reinsurance audit shows a property facultative risk placed 60% with a cross-border reinsurer. The file has no record that branches in India were offered it. The regulator asks for an explanation.', cause: 'The underwriter obtained terms from a foreign market and bound them directly because the capacity was available at once. The system stored only the final panel, not the offers.', fix: 'Make the offer round a first-class object: terms, category, reinsurer, offered at, response, share accepted. Block binding with a lower category while a higher one has not answered within the allowed time. The rule is in code tab 2. Keep the evidence, since the regulations require records of reinsurance contracts and offers.' },
    { title: 'Obligatory cession booked at last year’s terms', symptom: 'GIC Re’s quarterly account from a cedent does not reconcile. The cedent ceded 4% of premium but applied the previous year’s commission and included terrorism pool premium.', cause: 'The rule was a constant in code. The yearly notification changed conditions, and the pool exclusion was never modelled.', fix: 'Treat the notification as data: rate, attachment-date window, excluded premium types, commission terms, effective dates. Re-run the affected quarter from the transaction level and send a correction account. See <a href="re-contract-lifecycle.html">Contract lifecycle & technical accounting</a> for how corrections flow.' },
    { title: 'US cedent loses reserve credit', symptom: 'At year end a US insurer’s statutory surplus drops. Reserves ceded to an offshore reinsurer are disallowed in Schedule F.', cause: 'The reinsurer was neither licensed in the cedent’s state nor a reciprocal jurisdiction reinsurer, and the letter of credit securing its obligations had expired in November.', fix: 'Track collateral instruments with amounts and expiry dates against ceded reserves per reinsurer. Alert well before expiry. Since the US–EU and US–UK covered agreements, reinsurers from reciprocal jurisdictions that meet capital and solvency conditions need no collateral, but the status must be verified per state and year.' },
    { title: 'Flood year in India: large economic loss, small insured loss', symptom: 'Monsoon floods cause damage in the billions of dollars. The reinsurance claims that arrive are a small fraction of that.', cause: 'Most property in India is not insured against natural catastrophes. Swiss Re Institute’s resilience analysis puts the uninsured share of natural catastrophe exposure in India at about 93%, and floods account for roughly two thirds of the economic losses of the last two decades.', fix: 'The business lesson is the <b>protection gap</b>: growth potential for insurers and reinsurers, and a reason governments build pools. The engineering lesson: exposure data for India is sparse, so cat models carry more uncertainty there. See <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A factory in India is insured for INR 500 crore at a premium of INR 2.5 crore. The code computes the obligatory cession at 4%, the premium that would have been ceded at the old 20% rate, and GIC Re’s share of a INR 30 crore loss. What does it print?', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
  public static void main(String[] a) {
    BigDecimal sumInsured = new BigDecimal("5000000000");   // INR 500 crore factory
    BigDecimal premium    = new BigDecimal("25000000");     // INR 2.5 crore
    BigDecimal oblig      = new BigDecimal("0.04");         // FY2026-27 obligatory cession to GIC Re
    BigDecimal oldRate    = new BigDecimal("0.20");         // the rate two decades earlier

    BigDecimal cededSi   = sumInsured.multiply(oblig).setScale(0, RoundingMode.HALF_UP);
    BigDecimal cededPrem = premium.multiply(oblig).setScale(0, RoundingMode.HALF_UP);
    BigDecimal oldPrem   = premium.multiply(oldRate).setScale(0, RoundingMode.HALF_UP);
    BigDecimal lossShare = new BigDecimal("300000000").multiply(oblig).setScale(0, RoundingMode.HALF_UP);

    System.out.println(cededSi + " " + cededPrem + " " + oldPrem + " " + lossShare);
  }
}`, options: ['200000000 1000000 5000000 12000000', '20000000 100000 500000 1200000', '200000000 1000000 5000000 300000000', '2000000000 10000000 5000000 12000000'], answer: 0, run: true, expect: '200000000 1000000 5000000 12000000', explain: '4% of 500 crore is <b>20 crore</b> of sum insured. 4% of 2.5 crore is <b>10 lakh</b> of premium. At 20% it would have been <b>50 lakh</b>. The obligatory cession is proportional, so GIC Re pays 4% of every loss: 4% of 30 crore is <b>1.2 crore</b>.' },
    { kind: 'predict', q: 'After the 4% obligatory cession and a 36% retention, the rest of a risk is offered in order of preference. Each category states the most it will accept at the agreed terms. What does the code print?', lang: 'java', code: `import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
  public static void main(String[] a) {
    BigDecimal toPlace = new BigDecimal("100")
        .subtract(new BigDecimal("4"))     // obligatory cession to GIC Re
        .subtract(new BigDecimal("36"));   // cedent's own retention
    // capacity each category accepts at the best terms, in order of preference (percent of the risk)
    Map<String, BigDecimal> offers = new LinkedHashMap<>();
    offers.put("C1", new BigDecimal("25"));   // Indian reinsurers
    offers.put("C2", new BigDecimal("20"));   // FRBs and IIOs investing all retained premium in India
    offers.put("C3", new BigDecimal("30"));   // other IIOs
    offers.put("C4", new BigDecimal("40"));   // cross-border reinsurers
    StringBuilder sb = new StringBuilder();
    for (var e : offers.entrySet()) {
      BigDecimal take = e.getValue().min(toPlace);
      toPlace = toPlace.subtract(take);
      sb.append(e.getKey()).append('=').append(take).append(' ');
    }
    System.out.println(sb + "left=" + toPlace);
  }
}`, options: ['C1=25 C2=20 C3=30 C4=40 left=0', 'C1=25 C2=20 C3=15 C4=0 left=0', 'C1=15 C2=15 C3=15 C4=15 left=0', 'C1=25 C2=20 C3=30 C4=0 left=-15'], answer: 1, run: true, expect: 'C1=25 C2=20 C3=15 C4=0 left=0', explain: '100 − 4 − 36 = <b>60</b> to place. Category 1 takes 25 (35 left), category 2 takes 20 (15 left), category 3 wanted 30 but only 15 is left. The cross-border reinsurers get <b>nothing</b>, although they offered the most capacity. <code>LinkedHashMap</code> keeps insertion order. A <code>HashMap</code> would make the order, and so the legality of the placement, undefined.' },
    { kind: 'concept', q: 'A Bermuda reinsurer wants to assume business from a New York insurer without posting collateral. Which status makes that possible?', options: ['Any reinsurer rated A or better', 'A reciprocal jurisdiction reinsurer that meets the capital and solvency conditions', 'A member of the Reinsurance Association of America', 'A reinsurer that files IFRS 17 accounts'], answer: 1, explain: 'After the covered agreements with the EU (2017) and the UK (2018), the NAIC credit for reinsurance models added the <b>reciprocal jurisdiction</b> category. Bermuda, Japan and Switzerland are NAIC-recognised reciprocal jurisdictions. A qualifying reinsurer from such a jurisdiction can be given full credit with zero collateral. Otherwise the cedent needs a trust, letter of credit or funds withheld.' },
    { kind: 'concept', q: 'GIC Re reported a combined ratio of 106.02% for FY2025-26 and a profit after tax of INR 8,392 crore. How can both be true?', options: ['The combined ratio is misreported', 'Investment income on reserves and capital more than covered the underwriting loss', 'Indian reinsurers do not pay claims in the year of loss', 'Obligatory cessions are excluded from the ratio'], answer: 1, explain: 'A combined ratio above 100% means claims plus expenses exceeded premium: an underwriting loss of about 6 points. A reinsurer holds premiums and reserves for years and earns investment income on them. For GIC Re that income is large relative to premium, so the year was profitable overall.' },
    { kind: 'concept', q: 'An EU insurer cedes to a reinsurer based in Bermuda. Why is that treated like a cession to an EU reinsurer for solvency purposes?', options: ['Bermuda is an EU member state', 'The EU found Bermuda’s regime equivalent to Solvency II', 'All reinsurers rated A are treated alike', 'It is not: full collateral is required'], answer: 1, explain: 'Solvency II lets the European Commission declare a third country’s supervisory regime <b>equivalent</b>. Bermuda and Switzerland both have full equivalence, in force since 2016. Reinsurance contracts with firms based there are then treated in the same way as contracts with EU reinsurers.' },
    { kind: 'concept', q: 'Why does a Foreign Reinsurance Branch rank above a cross-border reinsurer of the same group in India’s order of preference?', options: ['Branches have better ratings', 'The branch holds assigned capital in India, is supervised by IRDAI and keeps premium and reserves in the country', 'Branches charge lower prices by law', 'Cross-border reinsurers may not write Indian risk at all'], answer: 1, explain: 'The policy aim is to keep premium, capital and expertise in India. A branch needs assigned capital, a net owned fund at group level, local staff and local solvency. A cross-border reinsurer brings capacity but none of that, so it is offered what the others did not take.' },
    { kind: 'concept', q: 'Hannover Re reported reinsurance revenue of EUR 26.8bn for 2025. AM Best’s ranking shows about USD 31.5bn. Why do the numbers differ?', options: ['AM Best adds investment income', 'Currency conversion: the ranking is in US dollars at the year-end rate', 'One is gross and one is net of retrocession', 'AM Best includes the parent Talanx'], answer: 1, explain: '26.8 × about 1.175 USD per EUR ≈ 31.5. Rankings convert every reporter to US dollars, so exchange rates move the order. AM Best noted that Munich Re overtaking Swiss Re on 2025 figures partly reflects the euro’s rise against the dollar, because Swiss Re reports in dollars.' }
  ],
  interview: [
    { q: 'How is the reinsurance market in India structured?', lvl: 'core', a: '<ul><li><b>GIC Re</b>: the national reinsurer, majority owned by the Government of India, listed in October 2017. FY2025-26: gross premium INR 44,007 crore (standalone), profit after tax INR 8,392 crore, combined ratio 106.02%.</li><li><b>Foreign Reinsurance Branches</b> since 2017: Munich Re, Swiss Re, Hannover Re, SCOR, RGA, Gen Re, XL (AXA), AXA France Vie, Allianz Global Corporate & Specialty, plus <b>Lloyd’s India</b>. Trade press counts about a dozen.</li><li><b>Private Indian reinsurers</b>: Valueattics Re (licence March 2025) and Allianz Jio Reinsurance (final authorisation 12 March 2026).</li><li><b>IIOs</b> in GIFT City under IFSCA, and <b>cross-border reinsurers</b> abroad.</li></ul>The cedents are four public-sector general insurers, the private general insurers, standalone health insurers, specialised insurers and the life insurers led by LIC. Non-life gross direct premium was about INR 3.36 lakh crore in FY2025-26, up about 9%.', fu: 'Why did foreign reinsurers open branches instead of staying cross-border?' },
    { q: 'What is the obligatory cession and how has it changed?', lvl: 'core', a: 'Section 101A of the Insurance Act, 1938 lets IRDAI require every general insurer to cede a percentage of each policy to the Indian reinsurer. It is a proportional cession: GIC Re receives that share of the premium, pays a commission and pays that share of every claim. The rate has fallen from 20% to 15%, then to 5%, and to 4% from FY2022-23. It was kept at 4% for FY2026-27, for policies attaching from 1 April 2026 to 31 March 2027, excluding terrorism and nuclear pool premiums. A June 2026 amendment confirmed that the whole obligatory cession goes to GIC Re even though other Indian reinsurers now exist.', fu: 'On which date field would you key the rate, and why not the booking date?' },
    { q: 'Explain the order of preference.', lvl: 'deep', a: 'After its own retention and the obligatory cession, an Indian cedent must seek terms and offer participation in this order (IRDAI reinsurance regulations as amended in August 2023, which cut six levels to four):<ol><li>Indian reinsurers.</li><li>IIOs that invest 100% of their retained premium from Indian business in India, and FRBs.</li><li>Other IIOs.</li><li>Other Indian insurers, only for per-risk facultative business in the segment they are registered for, and cross-border reinsurers.</li></ol>Each category is offered the best terms obtained. What it does not accept passes to the next. Cross-border reinsurers also need a filing reference number from IRDAI and are subject to rating-based limits. IRDAI published further proposed amendments in June 2026, so confirm the current wording before relying on this.' },
    { q: 'Who are the global peers and what distinguishes each?', lvl: 'core', a: 'AM Best’s ranking on 2025 figures (published August 2026) has two lists.<ul><li><b>Munich Re</b> (Germany): first among IFRS 17 reporters; also owns the primary insurer ERGO. FY2025 net result EUR 6.1bn.</li><li><b>Swiss Re</b>: second; see <a href="co-swiss-re.html">its profile</a>.</li><li><b>Hannover Re</b> (Germany, majority owned by Talanx): third; known for a low expense ratio. FY2025 net income EUR 2.6bn, reinsurance revenue EUR 26.8bn.</li><li><b>SCOR</b> (France): fourth; balanced between P&C and life. FY2025 net income EUR 851m.</li><li><b>China Re</b>: fifth; the state-backed national reinsurer of China.</li><li><b>Lloyd’s</b>: first among non-IFRS 17 reporters; a market of syndicates, not one company.</li><li><b>Berkshire Hathaway</b> (National Indemnity, Gen Re): second; very large capital and very large single deals.</li><li><b>RGA</b>: third; life and health only. FY2025 net premiums USD 17.2bn.</li><li><b>Everest</b>: fourth; reinsurance plus primary insurance.</li><li><b>RenaissanceRe</b> (Bermuda): fifth; property catastrophe specialist and a large manager of third-party capital.</li></ul>' },
    { q: 'Compare the capital regimes: SST, Solvency II, US RBC, Bermuda, India.', lvl: 'deep', a: '<ul><li><b>SST</b> (Switzerland, FINMA): market-consistent balance sheet, one-year 99% expected shortfall, internal models common for reinsurers.</li><li><b>Solvency II</b> (EU, since 2016): market-consistent balance sheet, SCR at one-year 99.5% value at risk, standard formula or approved internal model, plus an MCR floor. <b>Solvency UK</b> is the UK’s reformed version under the PRA.</li><li><b>US</b>: state regulators apply NAIC <b>risk-based capital</b>, a factor formula on statutory accounts with action levels (company action level at 200% of authorised control level).</li><li><b>Bermuda</b> (BMA): <b>BSCR</b> on an economic balance sheet, equivalent to Solvency II.</li><li><b>India</b> (IRDAI): a factor-based required solvency margin on premiums and claims, with a minimum solvency ratio of 1.5. A risk-based capital framework is being developed. Two quantitative impact studies have run, and as of late 2026 it is not in force.</li></ul>', fu: 'Why does expected shortfall react more to tail events than value at risk?' },
    { q: 'How does US “credit for reinsurance” work?', lvl: 'deep', a: 'A US cedent may reduce its statutory reserves for ceded business only if the reinsurer qualifies. A reinsurer licensed or accredited in the cedent’s state qualifies. So does a <b>certified</b> reinsurer, with collateral reduced by rating, and a <b>reciprocal jurisdiction</b> reinsurer, with no collateral if it meets minimum capital and solvency conditions. Any other reinsurer must secure its obligations with a trust, a letter of credit or funds withheld. The result is reported in Schedule F of the statutory statement. For systems this means tracking reinsurer status per state and year, collateral amount and expiry, and ceded reserves per reinsurer.' },
    { q: 'What changed in Indian insurance law in 2025–2026?', lvl: 'core', a: 'The <b>Sabka Bima Sabki Raksha (Amendment of Insurance Laws) Act, 2025</b> came into force on 5 February 2026. It raised the foreign direct investment limit in Indian insurers from 74% to <b>100%</b>. It lowered the net owned fund required of a foreign reinsurer that opens a branch from INR 5,000 crore to INR 1,000 crore. IRDAI then amended the branch and Lloyd’s India regulations to match. In the same period GIFT City attracted new reinsurer offices, among them PartnerRe, Lloyd’s, Saudi Re, Kuwait Re, Santam and MAPFRE Re, according to trade press in 2026.' },
    { q: 'Which pools exist in India and who runs them?', lvl: 'core', a: 'A pool is a shared reinsurance arrangement for a risk that single insurers cannot carry.<ul><li><b>Indian Market Terrorism Risk Insurance Pool (IMTRIP)</b>: formed in 2002 after terrorism cover was withdrawn worldwide; managed by GIC Re, with the non-life insurers as members.</li><li><b>India Nuclear Insurance Pool</b>: launched on 12 June 2015 with a capacity of INR 1,500 crore for operators’ liability under the Civil Liability for Nuclear Damage Act; managed by GIC Re.</li><li><b>Bharat Maritime Insurance Pool</b>: approved by the Union Cabinet on 18 April 2026 with a sovereign guarantee of INR 12,980 crore; GIC Re is the administrator.</li></ul>A national natural catastrophe pool has been discussed for years. I found no confirmed nat cat or surety pool as of December 2026, so do not state one as fact.' },
    { q: 'Where is India on IFRS 17 and risk-based capital?', lvl: 'deep', a: 'India’s equivalent of IFRS 17 is <b>Ind AS 117</b>. After several deferrals, IRDAI approved in March 2026 a framework that makes Ind AS reporting apply from 1 April 2026, with a one-year forbearance on request and parallel reporting under the old basis for up to two years. Risk-based capital is the next step: two quantitative impact studies have been run, the second in 2025, and the existing solvency rules continue until the new framework is notified. Treat both dates as moving and check IRDAI circulars. For an engineer the work is the same as in Europe a few years earlier: contract groups, discounting, risk adjustment, CSM, and two ledgers in parallel.' },
    { q: 'What must an engineer relearn when moving between these markets?', lvl: 'core', a: '<ul><li><b>Cession rules as code</b>: India’s obligatory cession and order of preference; US collateral; none of that in Switzerland or the EU.</li><li><b>Calendar</b>: India’s year runs April to March and most treaties renew on 1 April. Europe renews mainly on 1 January, Florida on 1 June.</li><li><b>Currency and units</b>: INR in lakh and crore; reporting in USD, EUR or CHF elsewhere; many-currency treaties everywhere.</li><li><b>Accounting standard</b>: IFRS 17, US GAAP plus statutory, Indian GAAP moving to Ind AS 117.</li><li><b>Regulatory returns</b>: SST report to FINMA, Solvency II quantitative reporting templates, NAIC statements with Schedule F, BMA filings, IRDAI returns and the yearly filing of the reinsurance programme.</li><li><b>Identifiers</b>: IRDAI registration numbers and filing reference numbers for cross-border reinsurers; NAIC company codes; LEIs in Europe.</li></ul>', fu: 'How would you design one codebase for all of them?' },
    { q: 'How would you design one treaty system for several jurisdictions?', lvl: 'deep', a: 'Keep the contract model universal: treaty, section, layer, share, account. Put jurisdiction rules in data and strategies. A rule table keyed by cedent jurisdiction, rule type and effective date holds rates and parameters such as the obligatory cession. A placement policy per jurisdiction validates the panel: free choice, preference order, or collateral check. Calendars and fiscal years come from a table per legal entity. Accounting is a separate layer that reads the same transactions and produces IFRS 17, statutory or Ind AS views. Every rule evaluation stores which rule version it used, so an old account can be explained after the rule changed.' },
    { q: 'With reinsurance experience, where could you work in India and what would you learn first?', lvl: 'core', a: '<b>Reinsurers</b>: GIC Re in Mumbai, the foreign branches, the two new private reinsurers, and offices in GIFT City. <b>Capability centres</b>: Swiss Re’s Global Business Solutions centre in Bengaluru has operated since 2001, with a second site in Hyderabad since 2022, and the company’s careers page speaks of more than 2,000 people. Other reinsurers and brokers also run technology and operations teams in India. <b>Brokers</b>: Aon, Guy Carpenter, Gallagher Re and Howden Re globally, and Indian reinsurance brokers such as J.B. Boda. <b>Cedents</b>: the reinsurance departments of general and health insurers. Learn first: the IRDAI reinsurance regulations, the obligatory cession notification, the April–March calendar, and Ind AS 117.' },
    { q: 'Where do the figures on this page come from?', lvl: 'core', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p>Public sources read in December 2026. Several pages could only be read through search summaries, so verify numbers at the source before quoting them.<ul><li><a href="https://www.taxmann.com/post/blog/irdai-fixes-4-obligatory-cession-for-general-insurance-corporation/" target="_blank" rel="noopener">Taxmann: IRDAI fixes 4% obligatory cession for 2026–27</a> and <a href="https://teamleaseregtech.com/updates/article/57081/irdai-amendment-to-obligatory-cession-requirements-for-fy-2026-27/" target="_blank" rel="noopener">TeamLease RegTech on the June 2026 amendment</a> (FY2026-27)</li><li><a href="https://www.business-standard.com/finance/insurance/irdai-retains-obligatory-cession-at-4-for-fy26-third-year-in-a-row-125030300857_1.html" target="_blank" rel="noopener">Business Standard: history of the obligatory cession rate</a> (March 2025)</li><li><a href="https://www.clydeco.com/en/insights/2023/09/brave-new-world-understanding-india-s-digital-pers" target="_blank" rel="noopener">Clyde & Co: amendments to the Re-insurance Regulations, 2023</a> and the <a href="https://financialservices.gov.in/beta/sites/default/files/2024-11/Insurance Regulatory and Development Authority of India (Re-insurance) Regulations, 2018.pdf" target="_blank" rel="noopener">consolidated IRDAI (Re-insurance) Regulations, 2018</a> (order of preference, as amended to 23 August 2023)</li><li><a href="https://financialservices.gov.in/beta/en/foreign-re-insurance-branches" target="_blank" rel="noopener">Department of Financial Services: foreign reinsurance branches</a> (list of branches)</li><li><a href="https://www.atlas-mag.net/en/articles/gic-re-fiscal-year-2025-2026-results" target="_blank" rel="noopener">Atlas Magazine: GIC Re fiscal year 2025-2026 results</a> (FY2025-26)</li><li><a href="https://www.reinsurancene.ws/irdai-grants-valueattics-re-reinsurer-licence/" target="_blank" rel="noopener">Reinsurance News: Valueattics Re licence</a> (March 2025) and <a href="https://www.insurancebusinessmag.com/reinsurance/news/breaking-news/allianz-jio-re-starts-operations-in-india-reinsurance-sector-570048.aspx" target="_blank" rel="noopener">Insurance Business: Allianz Jio Re starts operations</a> (March 2026)</li><li><a href="https://www.skadden.com/insights/publications/2026/02/indias-landmark-insurance-sector-reforms" target="_blank" rel="noopener">Skadden: India’s insurance sector reforms</a> and <a href="https://chambers.com/practice-guides/guides/insurance-reinsurance-2026/india/trends-and-developments" target="_blank" rel="noopener">Chambers Insurance & Reinsurance 2026, India</a> (2025 Act, in force 5 February 2026)</li><li><a href="https://www.freepressjournal.in/business/indias-general-insurance-industry-records-9-growth-in-fy26-reaches-336-lakh-crore" target="_blank" rel="noopener">Free Press Journal on the BCG FY26 general insurance round-up</a> (FY2025-26 premium)</li><li><a href="https://www.insurancebusinessmag.com/asia/news/breaking-news/irdai-approves-indian-accounting-standards-framework-for-insurer-reporting-570506.aspx" target="_blank" rel="noopener">Insurance Business: IRDAI approves Ind AS framework</a> (March 2026) and <a href="https://www.business-standard.com/finance/insurance/irdai-asks-insurers-to-complete-qis-2-by-october-15-125081402027_1.html" target="_blank" rel="noopener">Business Standard on the second RBC impact study</a> (August 2025)</li><li><a href="https://www.gicre.in/en/business" target="_blank" rel="noopener">GIC Re: pools it manages</a> and <a href="https://www.insurancejournal.com/news/international/2026/04/18/866456.htm" target="_blank" rel="noopener">Insurance Journal: maritime insurance pool</a> (April 2026)</li><li><a href="https://www.swissre.com/risk-knowledge/mitigating-climate-risk/building-resilience-in-india.html" target="_blank" rel="noopener">Swiss Re: Building resilience in India</a> (protection gap)</li><li><a href="https://www.insurancejournal.com/news/international/2026/08/18/881981.htm" target="_blank" rel="noopener">Insurance Journal: AM Best’s 50 largest reinsurers</a> (2025 figures, August 2026)</li><li><a href="https://www.munichre.com/en/company/media-relations/media-information-and-corporate-news/media-information/2026/media-release-2026-02-26.html" target="_blank" rel="noopener">Munich Re media release</a>, <a href="https://www.hannover-re.com/en/news/2026/hannover-re-grows-premium-volume-despite-highly-competitive-market-environment-and-generates-group-net-income-of-eur-26-billion-in-2025/" target="_blank" rel="noopener">Hannover Re results</a>, <a href="https://www.scor.com/en/press-release/fourth-quarter-2025-results" target="_blank" rel="noopener">SCOR results</a>, <a href="https://www.businesswire.com/news/home/20260204494129/en/Reinsurance-Group-of-America-Reports-Fourth-Quarter-Results" target="_blank" rel="noopener">RGA results</a> (all FY2025)</li><li><a href="https://www.swissre.com/careers/india.html" target="_blank" rel="noopener">Swiss Re careers, India</a> and <a href="https://www.swissre.com/media/press-release/2017/nr_20170123_india.html" target="_blank" rel="noopener">Swiss Re: branch licence in India</a> (January 2017)</li></ul>The capital-regime descriptions (SST, Solvency II, NAIC RBC, BSCR, credit for reinsurance) are standard regulatory knowledge and were not re-sourced line by line.' }
  ],
  code: [
    { title: 'Rules keyed by jurisdiction and date (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

enum Jurisdiction { CH, EU, UK, US, BM, IN }

// One row per notification. Never overwrite: a new year is a new row.
record CessionRule(Jurisdiction cedentCountry, String lineGroup, LocalDate attachFrom, LocalDate attachTo,
                   BigDecimal rate, String mandatoryReinsurer, List<String> excludedPremiumTypes, String legalRef) {
  boolean covers(LocalDate policyAttachDate) {
    return !policyAttachDate.isBefore(attachFrom) && !policyAttachDate.isAfter(attachTo);
  }
}

record Cession(String reinsurer, BigDecimal sumInsured, BigDecimal premium, String ruleRef) {}

final class StatutoryCessions {
  private final List<CessionRule> rules;
  StatutoryCessions(List<CessionRule> rules) { this.rules = rules; }

  // Most markets return empty. India returns the obligatory cession.
  Optional<Cession> apply(Jurisdiction cedent, String lineGroup, String premiumType,
                          LocalDate policyAttachDate, BigDecimal sumInsured, BigDecimal premium) {
    return rules.stream()
        .filter(r -> r.cedentCountry() == cedent && r.lineGroup().equals(lineGroup))
        .filter(r -> r.covers(policyAttachDate))                 // keyed on attachment, not booking date
        .filter(r -> !r.excludedPremiumTypes().contains(premiumType))
        .max(Comparator.comparing(CessionRule::attachFrom))
        .map(r -> new Cession(r.mandatoryReinsurer(),
            sumInsured.multiply(r.rate()).setScale(2, RoundingMode.HALF_UP),
            premium.multiply(r.rate()).setScale(2, RoundingMode.HALF_UP),
            r.legalRef()));
  }

  static StatutoryCessions sample() {
    return new StatutoryCessions(List.of(
      new CessionRule(Jurisdiction.IN, "GENERAL", LocalDate.of(2026, 4, 1), LocalDate.of(2027, 3, 31),
          new BigDecimal("0.04"), "GIC_RE", List.of("TERRORISM_POOL", "NUCLEAR_POOL"),
          "IRDAI notification April 2026, Insurance Act s.101A")));
      // earlier years: add one row per yearly notification; take rates from the notifications
  }
}`, note: 'The rule is data with a legal reference and a validity window. A policy attaching on 31 March 2026 falls outside this row and must find the FY2025-26 row. Switzerland, the EU, the UK, the US and Bermuda simply have no rows.' },
    { title: 'Placement policy per market (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

enum Category { INDIAN_REINSURER, FRB_OR_QUALIFYING_IIO, OTHER_IIO, CBR_OR_INDIAN_INSURER_FAC }

record Offer(String reinsurer, Category category, BigDecimal offeredShare, BigDecimal acceptedShare, boolean answered) {}

sealed interface PlacementPolicy permits FreeChoice, PreferenceOrder, CollateralCheck {
  List<String> violations(List<Offer> offers);
}

// Switzerland, EU, UK, Bermuda: the cedent chooses; credit quality is a risk matter, not a placement rule.
record FreeChoice() implements PlacementPolicy {
  public List<String> violations(List<Offer> offers) { return List.of(); }
}

// India: a lower category may only receive a share once every higher category has answered.
record PreferenceOrder() implements PlacementPolicy {
  public List<String> violations(List<Offer> offers) {
    return offers.stream()
        .filter(o -> o.acceptedShare().signum() > 0)
        .flatMap(o -> offers.stream()
            .filter(h -> h.category().ordinal() < o.category().ordinal() && !h.answered())
            .map(h -> o.reinsurer() + " bound before " + h.reinsurer() + " (" + h.category() + ") answered"))
        .distinct().toList();
  }
}

// US: placement is free, but credit depends on status or collateral, checked elsewhere per state.
record CollateralCheck() implements PlacementPolicy {
  public List<String> violations(List<Offer> offers) { return List.of(); }
}

final class Policies {
  static PlacementPolicy forCedent(Jurisdiction j) {
    return switch (j) {
      case IN -> new PreferenceOrder();
      case US -> new CollateralCheck();
      case CH, EU, UK, BM -> new FreeChoice();
    };
  }
}`, note: 'A sealed interface makes the compiler ask for a decision when a new market is added. The Indian check is deliberately about evidence: was every higher category offered the terms and did it answer.' },
    { title: 'Effective-dated rules and an audit query (Postgres)', lang: 'sql', code: `CREATE TABLE jurisdiction_rule (
  rule_id        bigserial PRIMARY KEY,
  jurisdiction   char(2)  NOT NULL,                 -- cedent country: IN, US, CH ...
  rule_type      text     NOT NULL,                 -- OBLIGATORY_CESSION, MIN_SOLVENCY_RATIO ...
  valid_during   daterange NOT NULL,                -- by policy attachment date
  value_numeric  numeric(9,6) NOT NULL,
  legal_ref      text     NOT NULL,
  EXCLUDE USING gist (jurisdiction WITH =, rule_type WITH =, valid_during WITH &&)   -- needs btree_gist
);

INSERT INTO jurisdiction_rule (jurisdiction, rule_type, valid_during, value_numeric, legal_ref) VALUES
  ('IN', 'OBLIGATORY_CESSION', '[2026-04-01,2027-04-01)', 0.04, 'IRDAI notification, April 2026'),
  ('IN', 'MIN_SOLVENCY_RATIO', '[2016-04-01,)',           1.50, 'IRDAI solvency regulations');

-- Rate for a policy attaching on a given date.
SELECT value_numeric FROM jurisdiction_rule
WHERE  jurisdiction = 'IN' AND rule_type = 'OBLIGATORY_CESSION' AND valid_during @> date '2026-07-15';

-- Audit: Indian placements where a lower category was bound while a higher one had not answered.
CREATE TABLE placement_offer (
  placement_id  bigint NOT NULL,
  reinsurer_id  text   NOT NULL,
  category      smallint NOT NULL CHECK (category BETWEEN 1 AND 4),
  offered_at    timestamptz NOT NULL,
  answered_at   timestamptz,
  accepted_pct  numeric(7,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (placement_id, reinsurer_id)
);

SELECT low.placement_id, low.reinsurer_id AS bound, high.reinsurer_id AS not_answered, high.category
FROM   placement_offer low
JOIN   placement_offer high
  ON   high.placement_id = low.placement_id
 AND   high.category < low.category
WHERE  low.accepted_pct > 0
AND   (high.answered_at IS NULL OR high.answered_at > low.answered_at);`, note: 'The exclusion constraint stops two overlapping versions of the same rule. The start date of the solvency row is a placeholder; take real validity dates from the regulations. The audit query is the SQL twin of the Java policy.' }
  ]
});
