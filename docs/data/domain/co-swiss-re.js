IA.register({
  track: 'domain',
  slug: 'co-swiss-re',
  title: 'Swiss Re: the firm in public facts',
  tagline: 'One of the world’s two largest reinsurers, based in Zurich since 1863. It reports three businesses: <b>P&C Re</b>, <b>L&H Re</b> and <b>Corporate Solutions</b>. Everything on this page comes from published reports, press releases and trade press, each figure with its period.',
  tldr: {
    problem: 'People who worked at a reinsurer often describe it as “an insurance company for insurance companies” and stop. An interviewer wants more: which business unit, what its contracts look like, what number the unit is steered on, and why a renewal date or a capital ratio shaped the system you built.',
    model: 'Swiss Re Ltd is a listed holding company (SIX Swiss Exchange) supervised as a group by FINMA. It earns money in three reported units. <b>P&C Re</b> reinsures property and casualty insurers and is steered on its <b>combined ratio</b>. <b>L&H Re</b> reinsures mortality, longevity and health risk and is steered on <b>net income</b>. <b>Corporate Solutions</b> insures large companies directly and is also steered on its combined ratio. Capital is measured by the <b>Swiss Solvency Test (SST)</b>. Since 2024 the accounts are in <b>IFRS</b>, so revenue is “insurance revenue” under IFRS 17, not premiums written.',
    hook: 'Three units, two steering numbers: a <b>combined ratio</b> for the two property and casualty businesses, a <b>net income</b> figure for life and health, and one group SST ratio above them.',
    facts: [
      { v: '1863', l: 'founded in Zurich; the oldest of today’s large reinsurers after Cologne Re (now part of Gen Re)' },
      { v: '200–250%', l: 'the group’s published target range for its SST ratio; it reported an estimated 259% as of 1 October 2026' },
      { v: '1 Jan 2024', l: 'date Swiss Re moved its group reporting from US GAAP to IFRS, and so to IFRS 17 for insurance contracts' }
    ]
  },
  intro: {
    what: 'Swiss Re sells protection to insurers (reinsurance) and to large companies (commercial insurance). This page is a public profile: how the group is organised, where the profit comes from, how big it is, who supervises it, and how the general ideas from the reinsurance pages show up in its published numbers. It does not describe internal systems. If you need the basics first, read <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>.',
    analogy: { icon: '🏔️', title: 'A shock absorber with three springs', text: 'An insurer’s results bounce with storms, court awards and pandemics. A reinsurer is the shock absorber under many insurers at once. Swiss Re has three springs: one for property and casualty treaties, one for life and health, and one that sits directly under large companies instead of under insurers.' },
    steps: [
      { t: 'The holding company', d: 'Swiss Re Ltd is the listed parent (ticker SREN on SIX Swiss Exchange), created as a holding company in 2011. The main risk carrier is Swiss Reinsurance Company Ltd in Zurich, with regulated subsidiaries and branches in many countries.' },
      { t: 'P&C Re', d: 'Property & Casualty Reinsurance. Clients are insurers. Contracts are treaties and facultative covers, proportional and non-proportional (see <a href="re-treaty-types.html">Treaty types</a>). FY2025: net income USD 2.8bn, combined ratio 79.4%, insurance revenue USD 18.7bn.' },
      { t: 'L&H Re', d: 'Life & Health Reinsurance. Clients are life insurers and pension funds. Contracts run for decades and cover mortality, longevity, disability and medical risk. FY2025: net income USD 1.3bn.' },
      { t: 'Corporate Solutions', d: 'Direct commercial insurance for large and mid-sized companies: property, liability, engineering, marine, credit and parametric covers. FY2025: net income USD 988m, combined ratio 86.5%.' },
      { t: 'What it has left', d: '<b>iptiQ</b>, a white-label digital insurer, was put under review in 2024. By the FY2025 results its parts had been sold or were going into run-off. Earlier, in 2020, the closed-book business ReAssure was sold to Phoenix Group.' },
      { t: 'The yearly rhythm', d: 'Targets are set at an investor update each December. Treaties renew on 1 January, 1 April and 1 June/1 July. Results come quarterly. The SST ratio is estimated at each quarter start and filed with FINMA.' }
    ],
    widget: 'co-swiss-re-intro',
    terms: [
      ['combined ratio', 'Claims plus expenses divided by revenue. Below 100% is an underwriting profit. Swiss Re’s targets for P&C Re and Corporate Solutions are combined ratios.'],
      ['insurance revenue', 'The IFRS 17 top line: the consideration earned for cover provided in the period. It replaces “premiums earned” and excludes deposit-like components.'],
      ['CSM', 'Contractual service margin: the unearned profit of long-term contracts held on the balance sheet and released as service is provided. Central to L&H Re.'],
      ['SST', 'Swiss Solvency Test: FINMA’s risk-based capital test. Risk-bearing capital is compared with the capital needed for a one-year adverse scenario (99% expected shortfall).'],
      ['large nat cat budget', 'The amount of large natural catastrophe claims assumed in the plan for a year. Claims below it flatter the combined ratio, claims above it hurt it.'],
      ['renewal', 'The date on which one-year treaties end and are renegotiated. About half of Swiss Re’s treaty book renews on 1 January.'],
      ['retrocession', 'Reinsurance bought by a reinsurer. It includes sidecars and catastrophe bonds placed with capital-market investors.'],
      ['sigma', 'The research series of the Swiss Re Institute, best known for the yearly count of insured catastrophe losses.']
    ]
  },
  visual: {
    title: 'Business units and targets',
    caption: 'Pick a business unit to see what it sells, what its contracts look like and its latest reported numbers. Then switch the period under “Target vs reported” to compare the published targets with what was reported. For combined ratios a shorter bar than the target is good. For net income a longer bar is good.'
  },
  gotchas: [
    { trap: 'Quoting a figure without its period', why: 'Every number on this page is a snapshot. Net income USD 4.8bn is FY2025. The SST ratio of 259% is an estimate as of 1 October 2026. The 2027 targets were set on 4 December 2026. A figure said without its date sounds like a guess.', fix: 'Say the period with the number. Before an interview, refresh the figures from the latest results press release and investor presentation on the company’s investor relations pages. They change every quarter.' },
    { trap: 'Comparing pre-2024 and post-2024 numbers', why: 'Until 2023 Swiss Re reported under US GAAP: premiums earned, and a combined ratio on that basis. From 1 January 2024 it reports under IFRS 17: insurance revenue, discounted claims reserves, a risk adjustment and a CSM. A 2022 combined ratio and a 2025 combined ratio are not the same measure.', fix: 'Compare like with like. The company restated 2023 under IFRS for comparison. For anything older, treat it as a different series.' },
    { trap: 'Calling Corporate Solutions “reinsurance”', why: 'Corporate Solutions writes insurance directly for companies. Its policyholders are corporates, its policies are subject to insurance contract law and local licensing, and it issues policies in many countries through a network. Only P&C Re and L&H Re are reinsurance.', fix: 'Name the unit and its client type. “Commercial insurance for large corporates” for Corporate Solutions, “treaty and facultative reinsurance for insurers” for P&C Re.' },
    { trap: 'Reading the nominal price change as the margin change', why: 'At the 1 January 2026 renewal Swiss Re reported a nominal price increase of 0.3%. It also raised its loss assumptions by 4.6% for inflation and model updates. The <b>net price change</b> was therefore −4.3%. Prices went up and margin went down.', code: 'net price change = nominal price change − change in loss assumptions\n   −4.3%         =        +0.3%        −          4.6%', lang: 'text', fix: 'Always ask which of the three numbers is being quoted: nominal, loss-assumption change, or net.' },
    { trap: 'Treating a low catastrophe year as skill', why: 'P&C Re’s 79.4% combined ratio in FY2025 benefited from large natural catastrophe claims well below budget. The budget is an expected value. One hurricane season can reverse it.', fix: 'When you discuss results, separate what is repeatable (price adequacy, expense ratio, reserve releases) from what is luck (cat claims against budget).' },
    { trap: 'Describing internal systems to show depth', why: 'Platform names, data volumes, client names and loss estimates before publication are confidential and usually covered by an agreement you signed. An interviewer in the same industry will also notice the indiscretion.', fix: 'Describe the public business, the general problem and your own contribution, for example (only if you built it): “a treaty administration service handling proportional and non-proportional accounts in 30 currencies”. Use only technology the company itself has published.' },
    { trap: 'Saying “Swiss Re is the largest reinsurer”', why: 'It depends on the year, the measure and the exchange rate. In AM Best’s ranking on 2024 figures Swiss Re was first among IFRS 17 reporters. On 2025 figures Munich Re was first again and Swiss Re second.', fix: 'Say “one of the two largest” and name the ranking and year if asked. See <a href="cmp-reinsurance.html">Reinsurance: India & global peers compared</a>.' }
  ],
  scenarios: [
    { title: 'Los Angeles wildfires, January 2025', symptom: 'Fires destroy thousands of homes in Pacific Palisades and Altadena. Within weeks every reinsurer is asked by analysts for its share of a loss that insurers have not finished counting.', cause: 'An event loss is known only after cedents report their own claims and apply their programmes. Until then a reinsurer estimates top-down: an industry loss estimate, its market share by cedent and layer, and the treaty terms. Swiss Re said publicly that it expected a loss of less than USD 700m, based on an industry loss of about USD 40bn. Its CFO described that as about 35% of the USD 2bn large nat cat budget for 2025.', fix: 'The domain lesson: an event has an early <b>estimate</b>, then reported claims, then paid claims, and the estimate is revised each quarter. Systems must keep every version with its date and basis. See <a href="re-reserving-claims.html">Claims, reserving & IBNR</a> and <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>. In the end the company reported large nat cat claims of USD 813m for the whole of 2025, mostly from the wildfires and Hurricane Melissa.' },
    { title: 'Reserve strengthening in US liability, 2024', symptom: 'A reinsurer with good current-year results reports a weak quarter because it adds to reserves for claims from policies written many years earlier.', cause: 'US liability claims settle slowly and court awards have grown faster than assumed (“social inflation”). When actual development runs above the expected pattern for several years, the reserves for old underwriting years are too low. Swiss Re announced in November 2024 that it had strengthened its US liability reserves by about USD 2.4bn in the third quarter of 2024.', fix: 'Long-tail business needs reserves reviewed against emerging development each quarter, by underwriting year and line. For an engineer this means triangles must be reproducible as of any past date, and a reserve change must be traceable to the data and assumption that caused it. Under IFRS 17 the change goes through the insurance service result in the period it is recognised.' },
    { title: 'A life portfolio review lowers the result, 2025', symptom: 'L&H Re reports net income of USD 1.3bn for FY2025 against a target of about USD 1.6bn, while the rest of the group beats its targets.', cause: 'The company reported that a review of its life and health portfolio, concluded in 2025, updated assumptions on parts of the in-force book. In long-duration business a small change in a mortality or lapse assumption applies to decades of future cash flows. Under IFRS 17, changes for profitable groups of contracts adjust the CSM, and changes for onerous groups hit profit at once.', fix: 'For life business, store assumptions as versioned data with effective dates, and keep contract groups (portfolio, annual cohort, profitability bucket) stable once set. The target for 2026 and 2027 is USD 1.7bn. For nine months of 2026 L&H Re reported USD 1.5bn.' },
    { title: 'Selling a business to free capital: ReAssure and iptiQ', symptom: 'A reinsurer holds businesses that tie up capital but are not reinsurance: a UK closed-book life consolidator and a digital white-label insurer.', cause: 'Closed-book life business needs large capital and earns a steady but low return. A digital insurer needs years of investment before it earns anything. Both dilute a group that is valued on its reinsurance returns.', fix: 'Swiss Re agreed in December 2019 to sell ReAssure to Phoenix Group for GBP 3.25bn, and the sale closed in July 2020. For iptiQ it announced a review in 2024. Its European P&C business went to Allianz Direct, other parts were sold in 2025, a sale of the Americas business was agreed, and the European life and health business was moved into run-off (FY2025 results, February 2026). The engineering lesson: a divestment is a data migration with a legal deadline. Policies, claims and history must be transferred complete and reconciled.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The code checks Swiss Re’s four published FY2025 targets against the reported results. What does it print?', lang: 'java', code: `import java.math.BigDecimal;

public class Main {
  record Target(String name, BigDecimal reported, BigDecimal target, boolean lowerIsBetter) {
    boolean met() {
      int c = reported.compareTo(target);
      return lowerIsBetter ? c < 0 : c > 0;
    }
  }
  public static void main(String[] a) {
    var fy2025 = java.util.List.of(
      new Target("Group net income USDbn", new BigDecimal("4.8"), new BigDecimal("4.4"), false),
      new Target("P&C Re combined ratio %", new BigDecimal("79.4"), new BigDecimal("85"), true),
      new Target("CorSo combined ratio %", new BigDecimal("86.5"), new BigDecimal("91"), true),
      new Target("L&H Re net income USDbn", new BigDecimal("1.3"), new BigDecimal("1.6"), false));
    StringBuilder sb = new StringBuilder();
    int met = 0;
    for (Target t : fy2025) {
      sb.append(t.met() ? "MET " : "MISSED ");
      if (t.met()) met++;
    }
    System.out.println(sb + "" + met + "/" + fy2025.size());
  }
}`, options: ['MET MET MET MET 4/4', 'MET MISSED MISSED MISSED 1/4', 'MET MET MET MISSED 3/4', 'MISSED MET MET MISSED 2/4'], answer: 2, run: true, expect: 'MET MET MET MISSED 3/4', explain: 'Net income 4.8 is above 4.4. A combined ratio is better when lower: 79.4 is below 85 and 86.5 is below 91. L&H Re earned 1.3 against about 1.6, so it missed. The flag <code>lowerIsBetter</code> matters: a naive “reported &gt; target” check would mark both combined ratios as missed.' },
    { kind: 'predict', q: 'Swiss Re publishes three numbers per renewal: nominal price change, change in loss assumptions and net price change. The code rebuilds the net figure for January and April 2026, and the premium gap on a treaty that cost 100.0 last year. What does it print?', lang: 'java', code: `import java.math.BigDecimal;

public class Main {
  // Swiss Re's renewal disclosure: net price change = nominal price change - change in loss assumptions
  static BigDecimal net(String nominalPct, String lossAssumptionPct) {
    return new BigDecimal(nominalPct).subtract(new BigDecimal(lossAssumptionPct));
  }
  public static void main(String[] a) {
    BigDecimal jan = net("0.3", "4.6");    // 1 January 2026
    BigDecimal apr = net("-2.5", "3.6");   // April 2026
    // premium needed next year to stand still on a 100.0 treaty: loss cost up 4.6%
    BigDecimal standStill = new BigDecimal("100.0").multiply(new BigDecimal("1.046"));
    BigDecimal charged = new BigDecimal("100.0").multiply(new BigDecimal("1.003"));
    System.out.println(jan + " " + apr + " " + standStill.subtract(charged).setScale(1, java.math.RoundingMode.HALF_UP));
  }
}`, options: ['4.9 1.1 4.9', '-4.3 -6.1 4.3', '-4.3 -1.1 0.3', '0.3 -2.5 4.6'], answer: 1, run: true, expect: '-4.3 -6.1 4.3', explain: 'January: +0.3 − 4.6 = <b>−4.3</b>. April: −2.5 − 3.6 = <b>−6.1</b>. On a 100.0 treaty the reinsurer needed 104.6 to keep its margin and charged 100.3, a gap of <b>4.3</b>. The mid-year figures (−1.2 nominal, +4.2 loss assumptions) were reported as −5.3 net. The subtraction gives −5.4, so the inputs were rounded.' },
    { kind: 'concept', q: 'Swiss Re said its Los Angeles wildfire loss would be below USD 700m and that its large nat cat budget for 2025 was USD 2bn. In January, what share of the full-year budget had one event used at most?', options: ['About 3.5%', 'About 35%', 'About 70%', 'More than 100%'], answer: 1, explain: '700 ÷ 2 000 = <b>35%</b>, the figure the CFO gave. The budget covers the whole year, including the US hurricane season from June to November, so using a third of it in January is uncomfortable but not a plan breach.' },
    { kind: 'concept', q: 'The estimated group SST ratio was 259% as of 1 October 2026 and the target range is 200–250%. What does being above the range usually lead to?', options: ['A fine from FINMA for holding too much capital', 'Pressure to grow the business or return capital to shareholders', 'An automatic downgrade by the rating agencies', 'Nothing: the range is a legal minimum'], answer: 1, explain: 'The regulatory minimum for the SST is 100%. The 200–250% range is the company’s own target. Above it, capital is idle, and management is expected to deploy it or return it. On 4 December 2026 the company announced a USD 1bn extraordinary share buyback together with its 2027 targets.' },
    { kind: 'concept', q: 'P&C Re’s insurance revenue fell in the first nine months of 2026 while its combined ratio stayed near 77%. Which reading fits the published commentary?', options: ['The unit lost its largest clients', 'In a softening market it gave up volume where the price no longer covered the risk', 'IFRS 17 no longer counts proportional treaties as revenue', 'Catastrophe claims were refunded by cedents'], answer: 1, explain: 'The company attributed the lower revenue to competitive market conditions and said it prioritised underwriting quality over volume. This is cycle management: shrink when prices fall, grow when they rise. A system that reports the renewal book must therefore show cancelled and reduced shares as clearly as new business.' },
    { kind: 'concept', q: 'Why is L&H Re steered on net income while P&C Re is steered on a combined ratio?', options: ['Life reinsurance has no claims', 'Life contracts run for decades, so one year’s claims-to-revenue ratio says little. Profit emerges from releasing the CSM and risk adjustment and from investment income', 'Regulators forbid combined ratios for life business', 'L&H Re does not report revenue'], answer: 1, explain: 'A one-year property treaty can be judged by claims and costs against revenue. A 30-year mortality treaty earns its profit slowly. For 2027 the company published that the L&H Re target assumes a CSM release of about 8–9% and a risk adjustment release of about 9–10% of the opening balances.' },
    { kind: 'concept', q: 'In 2001 Swiss Re was the lead insurer of the World Trade Center. The key dispute in court was whether the two aircraft impacts were one occurrence or two. Why did that matter?', options: ['Two occurrences would void the policy', 'The per-occurrence limit would be payable twice', 'Reinsurers do not cover terrorism', 'Only the first tower was insured'], answer: 1, explain: 'A limit applies per occurrence. Two occurrences would have meant two limits. The wording in force for each insurer decided the outcome, and for Swiss Re the jury found one occurrence. The lesson is the event definition, covered in <a href="re-treaty-types.html">Treaty types & how losses split</a>: one field on a claim, worth billions.' }
  ],
  interview: [
    { q: 'Tell me about Swiss Re in one minute.', lvl: 'core', a: 'Swiss Re is a reinsurance group founded in Zurich in 1863 and listed on SIX Swiss Exchange. It reports three businesses. <b>P&C Re</b> reinsures property and casualty insurers. <b>L&H Re</b> reinsures life and health insurers. <b>Corporate Solutions</b> insures large companies directly. For FY2025 it reported record group net income of USD 4.8bn, a return on equity of 19.6% and insurance revenue of USD 43.1bn. It is supervised as a group by FINMA and measures capital with the Swiss Solvency Test, with a target range of 200–250%.', fu: 'Which unit did your work support, and what was its steering metric?' },
    { q: 'Where does the profit come from?', lvl: 'core', a: 'FY2025 net income by unit: P&C Re USD 2.8bn, L&H Re USD 1.3bn, Corporate Solutions USD 988m. The three add up to more than the group total of USD 4.8bn because group items (financing costs, iptiQ and other items) are negative. P&C Re’s profit is underwriting margin on mostly one-year treaties plus investment income on reserves. L&H Re’s profit is the yearly release of the CSM and risk adjustment on long contracts. Corporate Solutions is commercial insurance margin.' },
    { q: 'What changed when Swiss Re moved to IFRS 17?', lvl: 'deep', a: 'From 1 January 2024 group reporting moved from US GAAP to IFRS. Under IFRS 17 the top line is <b>insurance revenue</b>, earned as cover is provided. Claims reserves are <b>discounted</b> and carry an explicit <b>risk adjustment</b>. Expected profit of long contracts is held as a <b>CSM</b> and released over time, while expected losses on <b>onerous</b> groups are booked at once. Contracts are grouped by portfolio, annual cohort and profitability. For systems this meant contract-group identifiers, discount curves locked in at inception, and far more granular sub-ledger data.', fu: 'Why does discounting make results more sensitive to interest rates?' },
    { q: 'Walk me through a treaty from quote to cash at a reinsurer like this.', lvl: 'core', a: 'A broker sends a submission before the renewal date. Underwriters and actuaries price it, using cat models for property (see <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>). The reinsurer quotes or signs a share on the slip. The contract is bound, wording is agreed, and the treaty is set up with its sections, shares and terms. For proportional treaties the cedent sends quarterly accounts of premium, commission and claims. For excess-of-loss covers a deposit premium is paid and adjusted later, and claims arrive as individual loss advices. Balances are settled net, often through the broker. Reserves are set per treaty and underwriting year. The full flow is in <a href="re-contract-lifecycle.html">Contract lifecycle & technical accounting</a>.' },
    { q: 'What is the SST and how does it differ from Solvency II?', lvl: 'deep', a: 'Both compare available capital with a risk-based requirement on a market-consistent balance sheet. The <b>SST</b> uses a 99% <b>expected shortfall</b> over one year: the average loss in the worst 1% of outcomes. <b>Solvency II</b> uses a 99.5% <b>value at risk</b>: the loss exceeded once in 200 years. The SST is supervised by FINMA and relies heavily on approved internal models for reinsurers. The legal minimum is 100%. Swiss Re’s own target is 200–250%. It reported estimates of 250% (1 January 2026), 264% (1 July 2026) and 259% (1 October 2026).', fu: 'Which events move an SST ratio between quarters?' },
    { q: 'What happens at a renewal and why do investors watch it?', lvl: 'core', a: 'Most treaties run one year. On the renewal date each is re-priced, re-sized or cancelled. Swiss Re publishes the premium volume renewed and the price change. At 1 January 2026 it renewed USD 12.4bn of treaty premium, in line with the volume up for renewal, with a nominal price change of +0.3% and a net price change of −4.3% after higher loss assumptions. In April 2026 it renewed USD 2.3bn, down 8%, at −2.5% nominal. At mid-year 2026 it reported −1.2% nominal, −5.3% net, with natural catastrophe volume down 9%. The pattern shows a softening market.' },
    { q: 'How does a reinsurer of this size manage its own catastrophe risk?', lvl: 'deep', a: 'First by limits per peril and region set in its risk appetite. Second by diversification across perils and lines. Third by <b>retrocession</b>. Swiss Re has a unit called Alternative Capital Partners that shares risk with investors through sidecars (the Sector Re programme has existed since 2007) and catastrophe bonds, and it also manages insurance-linked funds. The trade directory Artemis listed about USD 5.1bn of alternative capital under management for it as of Q2 2026. The company said it reduced its external nat cat retrocession at the January 2026 renewal, which raises net exposure, and set its large nat cat budget for P&C Re at USD 2.1bn for 2026.' },
    { q: 'What is the Swiss Re Institute and sigma?', lvl: 'core', a: 'The Swiss Re Institute is the group’s research arm. Its <b>sigma</b> series has tracked catastrophe losses and insurance markets for decades and is quoted across the industry. sigma 1/2026 put global insured natural catastrophe losses for 2025 at USD 107bn, the sixth year in a row above USD 100bn, with about USD 40bn from the Los Angeles wildfires. In December 2026 the Institute’s preliminary estimate for 2026 was about USD 90bn, the first year below USD 100bn in seven years, after a quiet Atlantic hurricane season.' },
    { q: 'Which technology has Swiss Re talked about publicly?', lvl: 'core', a: 'Only use what the company has published. It announced a strategic alliance with Microsoft in March 2020. Microsoft and Swiss Re said in September 2024 that Copilot for Microsoft 365 was rolled out to staff, and in April 2024 Swiss Re launched a generative AI underwriting assistant for life and health built on Azure OpenAI Service. Its automated life underwriting product <b>Magnum</b> is sold to insurers and, according to a Microsoft customer story, runs on Azure. In its December 2025 strategy update the company said it is building an AI platform with its long-term partner Palantir. It also offers <b>CatNet</b>, a natural hazard mapping tool, to clients.', fu: 'How would you describe your own stack without naming internal platforms?' },
    { q: 'Which moments in its history should you know?', lvl: 'core', a: '<ul><li><b>1863</b>: founded in Zurich after the 1861 fire that destroyed the town of Glarus showed Swiss insurers needed reinsurance.</li><li><b>1906</b>: the San Francisco earthquake, a very large loss for the young company, which it paid.</li><li><b>2001</b>: lead insurer of the World Trade Center, and the “one occurrence or two” litigation.</li><li><b>2006</b>: acquisition of GE Insurance Solutions.</li><li><b>2009</b>: after losses in the financial crisis, Berkshire Hathaway invested CHF 3bn in a convertible instrument, later repaid.</li><li><b>2020</b>: sale of ReAssure to Phoenix Group.</li><li><b>2024</b>: move to IFRS 17 and a reserve strengthening in US liability.</li><li><b>2025–2026</b>: exit from iptiQ, record FY2025 profit, softening prices.</li></ul>' },
    { q: 'Who regulates a group like this?', lvl: 'deep', a: '<b>FINMA</b> supervises the group and the Swiss carriers under the Insurance Supervision Act and applies the SST. Each foreign subsidiary or branch also answers to its local supervisor: US state insurance departments under NAIC standards, the PRA in the UK, the Luxembourg supervisor for its EU carriers under Solvency II, MAS in Singapore, and IRDAI for the India branch licensed in 2017. As a listed company it follows SIX Swiss Exchange rules on disclosure. Sanctions rules apply to every contract and payment; see <a href="sanc-basics.html">Sanctions basics</a>. The regimes are compared in <a href="cmp-reinsurance.html">Reinsurance: India & global peers compared</a>.' },
    { q: 'How should you talk about having worked there?', lvl: 'core', a: '<p><b>Template.</b> Use this only if you worked there, and replace every example with what you really did.</p><b>Safe and strong:</b> the domain (treaty or facultative, life or non-life, technical accounting, claims, reserving, pricing), the public scale (USD 43.1bn insurance revenue in FY2025, many currencies and legal entities), the constraints (quarter-end close, renewal peaks, auditability under IFRS 17 and the SST, data that arrives late and in bordereaux), and your own contribution with measurable outcomes. <b>Not to say:</b> client names, contract terms, loss estimates, internal platform and project names, team structures, anything not published. If asked for detail, answer with the general industry pattern from the topic pages and state that the specifics are confidential.', fu: 'Give a two-sentence version of your project that names no internal system.' },
    { q: 'Where do the figures on this page come from?', lvl: 'core', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p>All from public sources, read in December 2026. Check the latest versions before you quote them.<ul><li><a href="https://www.swissre.com/media/press-release/pr-20260227-fy-2025-press-release.html" target="_blank" rel="noopener">Swiss Re press release: record Group net income of USD 4.8 billion in 2025</a> (FY2025 results, SST at 1 January 2026, January 2026 renewals, iptiQ status)</li><li><a href="https://www.swissre.com/investors/annual-report-2025.html" target="_blank" rel="noopener">Swiss Re Annual Report 2025</a> (FY2025, targets table)</li><li><a href="https://www.swissre.com/media/press-release/pr-20261105-q3-2026-press-release.html" target="_blank" rel="noopener">Swiss Re press release: first nine months of 2026</a> (9M 2026, SST at 1 October 2026)</li><li><a href="https://www.swissre.com/media/press-release/pr-20260806-hy-2026-press-release.html" target="_blank" rel="noopener">Swiss Re press release: first half of 2026</a> (H1 2026, SST at 1 July 2026, mid-year renewals)</li><li><a href="https://www.swissre.com/media/press-release/pr-20260507-q1-2026-press-release.html" target="_blank" rel="noopener">Swiss Re press release: first quarter of 2026</a> (April 2026 renewals)</li><li><a href="https://www.swissre.com/media/press-release/pr-20251205-swiss-re-targets-2026.html" target="_blank" rel="noopener">Swiss Re targets for 2026</a> (5 December 2025) and <a href="https://www.swissre.com/media/press-release/pr-20261204-swiss-re-targets-2027.html" target="_blank" rel="noopener">targets for 2027</a> (4 December 2026)</li><li><a href="https://www.swissre.com/institute/research/sigma-research/sigma-2026-01-natcat-2025-wildfire-storm-risk.html" target="_blank" rel="noopener">Swiss Re Institute, sigma 1/2026</a> (insured catastrophe losses 2025) and the <a href="https://www.swissre.com/press-release/Global-insured-natural-catastrophe-losses-in-2026-fall-below-USD-100-billion-for-first-time-in-seven-years/d46ec198-1fd7-43d6-91e9-ece88dc58fde" target="_blank" rel="noopener">December 2026 preliminary estimate for 2026</a></li><li><a href="https://www.reinsurancene.ws/la-wildfires-35-of-swiss-res-fy25-nat-cat-budget-cfo-expects-event-to-mitigate-downward-price-pressure/" target="_blank" rel="noopener">Reinsurance News: LA wildfires and the 2025 nat cat budget</a> (February 2025)</li><li><a href="https://www.artemis.bm/news/swiss-re-reports-strong-profits-stable-renewals-reduces-external-nat-cat-retro" target="_blank" rel="noopener">Artemis: FY2025 results, renewals and retrocession</a> and its <a href="https://www.artemis.bm/ils-fund-managers/swiss-re/" target="_blank" rel="noopener">directory entry for Swiss Re’s alternative capital</a> (Q2 2026)</li><li><a href="https://www.insurancejournal.com/news/international/2026/08/18/881981.htm" target="_blank" rel="noopener">Insurance Journal on AM Best’s 50 largest reinsurers</a> (2025 figures, published August 2026)</li><li><a href="https://www.swissre.com/media/press-release/nr-20191206-swiss-re-agrees-to-sell-reassure-to-phoenix-group.html" target="_blank" rel="noopener">Swiss Re: agreement to sell ReAssure</a> (December 2019) and <a href="https://healthcareandprotection.com/swiss-re-completing-withdrawal-from-iptiq/" target="_blank" rel="noopener">Health & Protection on the iptiQ exit</a> (March 2026)</li><li><a href="https://news.microsoft.com/source/emea/2024/09/microsoft-and-swiss-re-drive-innovation-with-generative-ai-rollout/" target="_blank" rel="noopener">Microsoft and Swiss Re on generative AI</a> (September 2024) and <a href="https://www.reinsurancene.ws/swiss-re-puts-palantir-powered-ai-at-heart-of-new-strategy/" target="_blank" rel="noopener">Reinsurance News on the December 2025 strategy update</a></li><li><a href="https://www.swissre.com/about-us/history/established-1863.html" target="_blank" rel="noopener">Swiss Re company history</a></li></ul>Ratings were not re-verified line by line: AM Best affirmed A+ (Superior) in October 2025 and a Moody’s credit opinion of December 2026 shows Aa3 with a stable outlook. Check the company’s ratings page for S&P.' }
  ],
  code: [
    { title: 'Segment reporting and targets (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// A reported figure is meaningless without unit, measure and period.
enum Unit { GROUP, PC_RE, LH_RE, CORPORATE_SOLUTIONS }
enum Measure { NET_INCOME_USD_BN, COMBINED_RATIO_PCT, INSURANCE_REVENUE_USD_BN, SST_RATIO_PCT }

sealed interface Period permits FiscalYear, YearToDate, PointInTime {}
record FiscalYear(int year) implements Period {}
record YearToDate(int year, int months) implements Period {}
record PointInTime(LocalDate asOf) implements Period {}

record Reported(Unit unit, Measure measure, Period period, BigDecimal value, String source) {}

sealed interface Target permits AtLeast, Below, Range {
  boolean metBy(BigDecimal reported);
}
record AtLeast(BigDecimal floor) implements Target {
  public boolean metBy(BigDecimal r) { return r.compareTo(floor) >= 0; }
}
record Below(BigDecimal cap) implements Target {            // combined ratios: lower is better
  public boolean metBy(BigDecimal r) { return r.compareTo(cap) < 0; }
}
record Range(BigDecimal low, BigDecimal high) implements Target {
  public boolean metBy(BigDecimal r) { return r.compareTo(low) >= 0; }   // above the range is not a miss
}

class TargetCheck {
  public static void main(String[] args) {
    var fy = new FiscalYear(2025);
    var src = "FY2025 press release, 27 Feb 2026";
    record Row(Reported actual, Target target) {}
    var rows = List.of(
      new Row(new Reported(Unit.GROUP, Measure.NET_INCOME_USD_BN, fy, new BigDecimal("4.8"), src), new AtLeast(new BigDecimal("4.4"))),
      new Row(new Reported(Unit.PC_RE, Measure.COMBINED_RATIO_PCT, fy, new BigDecimal("79.4"), src), new Below(new BigDecimal("85"))),
      new Row(new Reported(Unit.CORPORATE_SOLUTIONS, Measure.COMBINED_RATIO_PCT, fy, new BigDecimal("86.5"), src), new Below(new BigDecimal("91"))),
      new Row(new Reported(Unit.LH_RE, Measure.NET_INCOME_USD_BN, fy, new BigDecimal("1.3"), src), new AtLeast(new BigDecimal("1.6"))),
      new Row(new Reported(Unit.GROUP, Measure.SST_RATIO_PCT, new PointInTime(LocalDate.of(2026, 1, 1)), new BigDecimal("250"), src),
              new Range(new BigDecimal("200"), new BigDecimal("250"))));
    rows.forEach(r -> System.out.printf("%-20s %-26s %6s %s%n",
        r.actual().unit(), r.actual().measure(), r.actual().value(), r.target().metBy(r.actual().value()) ? "met" : "missed"));
  }
}`, note: 'The model forces three things a spreadsheet forgets: the period type (a year, a year-to-date or a point in time), the direction of “better”, and the source of each number. Values are the published FY2025 figures.' },
    { title: 'A renewal book (Postgres)', lang: 'sql', code: `-- One row per treaty share that was up for renewal or newly written at a renewal date.
-- Figures in the sample are invented. The shape follows what reinsurers publish:
-- volume up for renewal, cancelled, change on renewed, new business, price change.
CREATE TABLE renewal_item (
  renewal_date        date        NOT NULL,              -- 1 Jan, 1 Apr, 1 Jun, 1 Jul
  treaty_id           text        NOT NULL,
  line_of_business    text        NOT NULL,              -- PROPERTY_CAT, CASUALTY, SPECIALTY ...
  outcome             text        NOT NULL CHECK (outcome IN ('RENEWED','CANCELLED','NEW')),
  expiring_premium    numeric(18,2) NOT NULL DEFAULT 0,  -- our share, USD
  renewed_premium     numeric(18,2) NOT NULL DEFAULT 0,
  nominal_price_chg   numeric(7,4),                      -- +0.0030 = +0.3%
  loss_assumption_chg numeric(7,4),                      -- +0.0460 = +4.6%
  PRIMARY KEY (renewal_date, treaty_id)
);

-- The renewal walk: up for renewal -> cancelled -> change on renewed -> new -> total.
SELECT renewal_date,
       sum(expiring_premium)                                             AS up_for_renewal,
       -sum(expiring_premium) FILTER (WHERE outcome = 'CANCELLED')       AS cancelled,
       sum(renewed_premium - expiring_premium) FILTER (WHERE outcome = 'RENEWED') AS change_on_renewed,
       sum(renewed_premium) FILTER (WHERE outcome = 'NEW')               AS new_business,
       sum(renewed_premium)                                              AS total_renewed
FROM   renewal_item
GROUP  BY renewal_date
ORDER  BY renewal_date;

-- Premium-weighted price change on the renewed book, nominal and net of loss assumptions.
SELECT renewal_date, line_of_business,
       round(100 * sum(renewed_premium * nominal_price_chg) / nullif(sum(renewed_premium), 0), 1)   AS nominal_pct,
       round(100 * sum(renewed_premium * (nominal_price_chg - loss_assumption_chg))
                 / nullif(sum(renewed_premium), 0), 1)                                              AS net_pct
FROM   renewal_item
WHERE  outcome = 'RENEWED'
GROUP  BY renewal_date, line_of_business;`, note: 'Price changes must be premium-weighted, and only over renewed business. New business has no expiring price to compare with. Cancelled shares belong in the walk, not in the price change.' },
    { title: 'Event loss estimates with history (Postgres)', lang: 'sql', code: `-- A large event (for example the January 2025 Los Angeles wildfires) gets many estimates.
-- Never update an estimate in place. Each revision is a new row with its basis and date.
CREATE TABLE cat_event (
  event_id     text PRIMARY KEY,           -- internal id, mapped to industry ids such as PCS or PERILS
  name         text NOT NULL,
  peril        text NOT NULL,              -- WILDFIRE, WINDSTORM, EARTHQUAKE, FLOOD
  occurred_on  date NOT NULL
);

CREATE TABLE event_estimate (
  event_id        text NOT NULL REFERENCES cat_event,
  as_of           date NOT NULL,
  basis           text NOT NULL CHECK (basis IN ('TOP_DOWN_MARKET_SHARE','CEDENT_REPORTED','PAID')),
  industry_loss   numeric(18,2),           -- the assumption behind a top-down estimate
  net_loss_usd    numeric(18,2) NOT NULL,  -- after retrocession
  approved_by     text NOT NULL,
  PRIMARY KEY (event_id, as_of, basis)
);

-- Usage of the yearly large nat cat budget as known on a given date.
WITH latest AS (
  SELECT DISTINCT ON (e.event_id) e.event_id, e.net_loss_usd
  FROM   event_estimate e
  JOIN   cat_event c USING (event_id)
  WHERE  c.occurred_on BETWEEN date '2025-01-01' AND date '2025-12-31'
  AND    e.as_of <= date '2025-02-27'
  ORDER  BY e.event_id, e.as_of DESC
)
SELECT sum(net_loss_usd)                               AS large_cat_claims,
       2000000000::numeric                             AS budget_2025,
       round(100 * sum(net_loss_usd) / 2000000000, 1)  AS pct_of_budget
FROM   latest;`, note: 'With a single wildfire estimate of 700m the query returns 35.0% of the 2025 budget, the public figure. The as-of filter is what lets you reproduce what was known at any reporting date.' }
  ]
});
