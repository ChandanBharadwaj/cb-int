IA.register({
  track: 'domain',
  slug: 'co-ubs',
  title: 'UBS: the firm in public facts',
  tagline: 'UBS Group AG is a Swiss bank whose centre of gravity is <b>wealth management</b>: it looks after about <b>USD 7.3 trillion</b> of client assets (30 September 2026) and earns roughly half its revenue from doing so. Since 2023 its public story has been the takeover and integration of <b>Credit Suisse</b>, and the Swiss capital rules being rewritten because of it. Everything here comes from published reports.',
  tldr: {
    problem: 'Candidates from a large bank often cannot describe the firm itself: what it sells, which division earns the money, who regulates it, what changed after Credit Suisse. Interviewers read that as “worked on a ticket queue, never understood the business”. The opposite mistake is worse: sharing internal detail.',
    model: 'One listed holding company, <b>UBS Group AG</b>. Four business divisions (Global Wealth Management, Personal &amp; Corporate Banking, Asset Management, Investment Bank) plus <b>Non-core and Legacy</b>, the run-off unit for unwanted Credit Suisse positions. Wealth management is the core; the investment bank is kept deliberately small relative to it; Switzerland is the home market and the home regulator.',
    hook: 'Say it in one breath: “A wealth manager with a Swiss universal bank and a capital-light investment bank attached, regulated by FINMA under the too-big-to-fail regime, three years into absorbing Credit Suisse.” Then talk about <b>your</b> slice of it.',
    facts: [
      { v: '12 Jun 2023', l: 'UBS completed the acquisition of Credit Suisse (announced 19 March 2023); the two parent banks merged on 31 May 2024' },
      { v: 'USD 7.3trn', l: 'group invested assets at 30 September 2026 (3Q26 report); passed USD 7trn for the first time at end-2025' },
      { v: '14.7%', l: 'CET1 capital ratio at 30 September 2026; the firm’s stated target is around 14%' }
    ]
  },
  intro: {
    what: 'A bank this size is easier to understand as five businesses under one roof. <b>Global Wealth Management</b> advises wealthy people and families and holds their portfolios. <b>Personal &amp; Corporate Banking</b> is the everyday Swiss bank: accounts, cards, mortgages, company loans. <b>Asset Management</b> runs funds and mandates for institutions and for the wealth clients. The <b>Investment Bank</b> trades and advises companies. <b>Non-core and Legacy</b> is a wind-down bucket created after Credit Suisse. If the general ideas are new, read <a href="bank-how-banks-work.html">how banks work</a> and <a href="bank-wealth-management.html">wealth management</a> first; this page only adds what is specific and public about this firm.',
    analogy: { icon: '🏔️', title: 'A private-client firm that also owns a high-street bank', text: 'Think of a large family-office business. To serve its clients well it also needs a trading desk (to execute their orders), a fund factory (to make products) and, at home, a retail bank. Each of those is a division. The trading desk exists mainly because the clients need it, which is why the firm caps how much capital it may use.' },
    steps: [
      { t: 'One holding company, several legal entities', d: '<b>UBS Group AG</b> is the listed parent (SIX Swiss Exchange and NYSE; it reports in US dollars under IFRS). Below it sit <b>UBS AG</b> (the main bank), <b>UBS Switzerland AG</b> (the Swiss booking entity), a US intermediate holding company and an EU bank, <b>UBS Europe SE</b>. Group numbers and UBS AG numbers differ; always say which you are quoting.' },
      { t: 'Wealth management is the engine', d: 'FY2025 reported revenue was USD 49,573m. Global Wealth Management contributed USD 25,960m of it (52%) and USD 5,207m of the USD 8,853m profit before tax. It earns fees on invested assets, interest on client deposits and loans (<a href="bank-wealth-management.html">Lombard loans</a>, mortgages), and commissions on transactions.' },
      { t: 'The Swiss bank and the fund business', d: 'Personal &amp; Corporate Banking earned USD 9,154m revenue and USD 2,497m profit before tax in FY2025, almost all in Switzerland. Asset Management earned USD 3,156m and USD 719m: management fees on assets, plus performance fees that swing from year to year.' },
      { t: 'The investment bank is sized on purpose', d: 'Investment Bank revenue was USD 12,340m in FY2025 (profit before tax USD 2,819m). It has two parts: Global Banking (advice, share and bond issues) and Global Markets (equities, FX, rates, financing). See <a href="bank-trade-lifecycle.html">trade lifecycle</a> for what its systems do.' },
      { t: 'Credit Suisse changed the scale', d: 'Announced on 19 March 2023 under emergency law, closed on 12 June 2023. Since then: legal entities merged (2024), clients moved onto UBS platforms (finished March 2026), old systems being switched off, costs taken out. Unwanted positions sit in Non-core and Legacy and are run down.' },
      { t: 'The regulator’s answer: more capital', d: 'Switzerland decided a bank this large relative to the country needs thicker buffers. The contested proposal is how much top-quality capital (CET1) the Swiss parent must hold against its <b>foreign subsidiaries</b>. As of late December 2026 the bill is still in parliament. See <a href="bank-risk-capital.html">risk and capital</a> for what CET1 means.' }
    ],
    widget: 'co-ubs-intro',
    terms: [
      ['Invested assets', 'Client assets the firm manages or holds for investment purposes. They belong to clients and are <b>not</b> on the bank’s balance sheet. Fees are charged on them.'],
      ['Total assets', 'The bank’s own balance sheet: loans, securities, cash at central banks. USD 1,617bn at 31 December 2025.'],
      ['CET1 ratio', 'Common Equity Tier 1 capital divided by risk-weighted assets. The main measure of a bank’s loss-absorbing strength.'],
      ['Reported vs underlying', 'Reported is the IFRS figure. Underlying strips out items the firm calls non-recurring, mainly integration costs and acquisition accounting effects. Both are published; never mix them.'],
      ['Net new assets', 'Client money coming in minus money going out, excluding market moves. The growth measure for a wealth manager.'],
      ['Too big to fail (TBTF)', 'The Swiss regime for systemically important banks: higher capital, loss-absorbing debt and a plan to wind the bank down without taxpayers.'],
      ['Booking centre', 'The legal entity and country where a client’s account is kept. It decides which law, regulator and data rules apply.'],
      ['Non-core and Legacy', 'The division that holds positions and businesses the firm does not want to keep, mostly inherited from Credit Suisse, and sells or runs them off.']
    ]
  },
  visual: {
    title: 'Division explorer and the Credit Suisse timeline',
    caption: 'Click a division to see what it does, how it earns, its FY2025 reported revenue and profit before tax, and which general domain pages it maps to. Then switch to the timeline and click a milestone. Figures are from the 4Q25 results and the 2Q26/3Q26 reports; they will be stale after each quarterly result.'
  },
  gotchas: [
    { trap: 'Quoting invested assets as “the bank’s assets”', why: 'USD 7.3trn of invested assets is <b>client</b> money held or managed by the firm. The balance sheet is about USD 1.6trn. Mixing them makes a bank sound four times larger than it is and tells an interviewer you do not know what a custody or advisory relationship is.', fix: 'Say “invested assets” for client money and “total assets” for the balance sheet. Fees come from the first; capital requirements come from the second (through risk-weighted assets).' },
    { trap: 'Mixing UBS Group AG and UBS AG numbers', why: 'Both publish annual reports. UBS AG is a subsidiary and its consolidated figures differ: for 2025 it reports about 61,899 full-time equivalents, the Group about 103,177, because many staff sit in service companies outside UBS AG.', fix: 'Quote Group figures unless the question is about a legal entity, and name the entity when you do.' },
    { trap: 'Mixing reported and underlying figures', why: 'FY2025 profit before tax was USD 8,853m reported and USD 11,729m underlying. The gap is mostly integration expense. A ratio built from one basis in the numerator and the other in the denominator is meaningless.', fix: 'Carry a <code>basis</code> attribute on every stored figure and refuse to combine rows with different bases. The code tab shows this.' },
    { trap: 'Treating the Swiss capital proposal as law', why: 'The Federal Council sent its bill to parliament on 22 April 2026 (100% CET1 backing of foreign subsidiaries). The Council of States voted for 90% in September 2026. The National Council debate was moved to the spring session in March 2027. Nothing is final.', fix: 'Say “proposed” and give the stage. For a system, model capital rules with an effective date and a status, never as a constant.' },
    { trap: 'Describing the integration from the inside', why: 'What was migrated in which wave, on which platform, with which defects, is confidential. Repeating it in an interview breaches your obligations and worries the interviewer about what you would say about <b>them</b>.', fix: 'Use the public milestones on this page for context, then describe your own work in general engineering terms: volumes in orders of magnitude, patterns, trade-offs, what you learned.' },
    { trap: 'Figures on this page go stale', why: 'The firm reports every quarter (late January/early February, late April, late July, late October). Invested assets, CET1 and cost-saving totals on this page are as of FY2025, 30 June 2026 or 30 September 2026. The capital bill moves with each parliamentary session.', fix: 'Before an interview, open the latest quarterly media release on the UBS investor relations site and the Federal Department of Finance page on too-big-to-fail, and refresh the five numbers you intend to quote.' },
    { trap: 'Saying “Swiss bank” as if secrecy still defined it', why: 'Switzerland has exchanged account data automatically with partner countries since 2018 (first exchange for 2017 data) under the OECD standard. Client confidentiality still exists in Swiss law, but it does not shield foreign clients from their tax authorities.', fix: 'Describe the model as cross-border wealth management with full tax transparency, strict <a href="sanc-kyc-aml.html">KYC</a> and <a href="sanc-screening.html">sanctions screening</a>.' }
  ],
  scenarios: [
    { title: 'A segment dashboard does not add up to the group total', symptom: 'A reporting service sums the five divisions for FY2025 profit before tax and gets USD 10,043m. The published group figure is USD 8,853m. An analyst files a defect.', cause: 'The sum left out <b>Group Items</b>, the column that holds central costs, hedging effects and eliminations (USD −1,190m in FY2025). Segment reporting always has such a reconciling column. Separately, published revenue lines can differ from their sum by 1 because each is rounded.', fix: 'Model Group Items as a first-class segment, reconcile <code>sum(segments) = group</code> within a rounding tolerance on every load, and fail the load if it does not tie.', fixCode: `-- every period and basis must tie to the published group line within 2 (rounding)
select period, basis, sum(pbt_usd_m) as from_segments, max(group_pbt_usd_m) as published
from   segment_result join group_result using (period, basis)
group  by period, basis
having abs(sum(pbt_usd_m) - max(group_pbt_usd_m)) > 2;`, lang: 'sql' },
    { title: 'After a platform migration weekend, positions do not reconcile', symptom: 'A general pattern in any bank merger, not a description of a real event: on Monday the target platform shows a client’s holdings correctly in quantity, but market value and accrued interest differ slightly from the source statement.', diagnose: 'Compare quantity, price, FX rate and accrual per position. Quantities match; differences come from price source, valuation cut-off time and day-count convention.', cause: 'Two platforms can both be “right” with different reference data: a different closing price source, a different FX fixing time, 30/360 against ACT/365. Migration moves positions, not conventions.', fix: 'Reconcile in layers: first quantities and cash (must match exactly), then valuation with documented tolerances and an agreed convention mapping. Freeze reference data for the cut-over snapshot. See <a href="bank-accounts-ledger.html">accounts and ledger</a> and <a href="am-reference-data.html">reference data</a>.' },
    { title: 'A candidate quotes last year’s numbers', symptom: 'In an interview you say “about five trillion in assets and a thirteen billion savings target”. The interviewer, who follows the sector, corrects both.', cause: 'Invested assets passed USD 7trn at end-2025 and were USD 7.3trn at 30 September 2026. The firm said with its 3Q26 results that it had delivered USD 13.2bn of gross cost savings and expected USD 13.7bn in total, above the earlier target of about USD 13.5bn.', fix: 'Quote numbers with a date (“as of the third-quarter report”) and round honestly. A dated approximate number sounds informed; a precise stale one sounds careless.' },
    { title: 'One client, two booking centres, one report', symptom: 'A consolidated client report shows a Swiss-booked and a Singapore-booked portfolio. The Singapore data arrives late and some fields are masked.', cause: 'Each booking centre is a separate legal entity under local law. Client-identifying data may only leave the jurisdiction under conditions (consent, outsourcing rules, local secrecy and data-protection law), and each entity has its own end-of-day.', fix: 'Design consolidation around legal entity and jurisdiction: per-entity data stores, explicit cross-border entitlements, as-of timestamps per source on every report, and pseudonymised keys where raw identifiers may not travel. This is a general constraint of cross-border wealth management.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'FY2025 group figures as reported, in USD million: total revenues 49,573, operating expenses 40,197, profit before tax 8,853. What are the cost/income ratio and the missing line between revenue and profit?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // UBS Group FY2025, USD million, as reported
        BigDecimal revenues = new BigDecimal("49573");
        BigDecimal opex = new BigDecimal("40197");
        BigDecimal profitBeforeTax = new BigDecimal("8853");

        BigDecimal costIncome = opex.multiply(BigDecimal.valueOf(100))
                .divide(revenues, 1, RoundingMode.HALF_UP);
        BigDecimal creditLoss = revenues.subtract(opex).subtract(profitBeforeTax);

        System.out.println(costIncome + "% " + creditLoss);
    }
}`, options: ['81.1% 523', '81.1% 9376', '123.3% 523', '17.9% 0'], answer: 0, run: true, expect: '81.1% 523', explain: 'Cost/income = 40,197 / 49,573 = <b>81.1%</b>, the figure the firm published for FY2025. Revenue minus expenses is 9,376, yet profit before tax is 8,853. The difference, <b>523</b>, is <b>credit loss expense</b>: operating profit before tax = total revenues − credit loss expense − operating expenses.' },
    { kind: 'predict', q: 'FY2025 reported revenue by division. What are the shares of Global Wealth Management and the Investment Bank, and by how much does the sum of the published lines differ from the published total?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    public static void main(String[] a) {
        // FY2025 total revenues as reported, USD million
        Map<String, Integer> rev = new LinkedHashMap<>();
        rev.put("GWM", 25960);
        rev.put("PC", 9154);
        rev.put("AM", 3156);
        rev.put("IB", 12340);
        rev.put("NCL", 154);
        rev.put("GroupItems", -1190);
        int published = 49573;

        int sum = rev.values().stream().mapToInt(Integer::intValue).sum();
        BigDecimal gwm = BigDecimal.valueOf(rev.get("GWM") * 100L)
                .divide(BigDecimal.valueOf(published), 1, RoundingMode.HALF_UP);
        BigDecimal ib = BigDecimal.valueOf(rev.get("IB") * 100L)
                .divide(BigDecimal.valueOf(published), 1, RoundingMode.HALF_UP);

        System.out.println(gwm + " " + ib + " " + (sum - published));
    }
}`, options: ['52.4 24.9 0', '52.4 24.9 1', '58.8 24.9 1', '50.0 25.0 -1190'], answer: 1, run: true, expect: '52.4 24.9 1', explain: 'GWM = 25,960 / 49,573 = <b>52.4%</b>; IB = <b>24.9%</b>. The six published lines add to 49,574, one more than the published 49,573, because each line is rounded to the nearest million. A reconciliation must allow a small rounding tolerance, and Group Items (−1,190) must be included or nothing ties.' },
    { kind: 'predict', q: 'Illustrative numbers only. A Swiss parent bank carries its foreign subsidiaries at 1,000. Today roughly 45% of that must be backed with CET1. What is the CET1 backing today, and how much <b>more</b> would 90% and 100% need?', code: `import java.math.BigDecimal;

public class Main {
    record Rule(String name, String cet1Share) {}

    public static void main(String[] a) {
        // Illustrative only: carrying value of foreign subsidiaries in the parent bank's books
        BigDecimal participation = new BigDecimal("1000");
        Rule today = new Rule("about 45% CET1 today", "0.45");
        Rule senate = new Rule("90% (Council of States, Sept 2026)", "0.90");
        Rule government = new Rule("100% (Federal Council bill)", "1.00");

        BigDecimal base = participation.multiply(new BigDecimal(today.cet1Share()));
        StringBuilder out = new StringBuilder();
        for (Rule r : new Rule[] { senate, government }) {
            BigDecimal need = participation.multiply(new BigDecimal(r.cet1Share()));
            out.append(need.subtract(base).setScale(0)).append(' ');
        }
        System.out.println(base.setScale(0) + " " + out.toString().trim());
    }
}`, options: ['450 900 1000', '450 450 550', '1000 100 0', '550 450 450'], answer: 1, run: true, expect: '450 450 550', explain: 'Today: 45% × 1,000 = <b>450</b>. At 90% the requirement is 900, so <b>+450</b>; at 100% it is 1,000, so <b>+550</b>. This is why the percentage matters so much: the proposal roughly doubles the top-quality capital the parent must hold against the same subsidiaries. The 1,000 is invented; the firm’s own published estimates of the effect are in the interview section.' },
    { kind: 'concept', q: 'Which statement about invested assets is correct?', options: ['They are the bank’s balance sheet', 'They are client assets held or managed by the firm; they are off the balance sheet and generate fee income', 'They are the bank’s own securities portfolio', 'They equal risk-weighted assets'], answer: 1, explain: 'Invested assets (USD 7.3trn at 30 September 2026) belong to clients. The balance sheet (total assets, about USD 1.6trn) holds the bank’s own loans, securities and cash. Capital ratios are computed on risk-weighted assets, a third and different number.' },
    { kind: 'concept', q: 'Which division holds the positions the firm wants to exit after the Credit Suisse acquisition?', options: ['Investment Bank', 'Group Items', 'Non-core and Legacy', 'Asset Management'], answer: 2, explain: 'Non-core and Legacy was set up to run down unwanted positions and businesses. Its revenue is small (USD 154m in FY2025) and it reported a loss before tax (USD −1,199m) because it still carries costs while it shrinks.' },
    { kind: 'concept', q: 'As of late December 2026, what is the status of the Swiss proposal on capital for foreign subsidiaries of systemically important banks?', options: ['In force since January 2026', 'Withdrawn by the Federal Council', 'Bill before parliament: Council of States voted for 90% CET1 backing; National Council debate postponed to the March 2027 session', 'Approved by referendum'], answer: 2, explain: 'The Federal Council adopted its dispatch on 22 April 2026 proposing full (100%) CET1 backing. The Council of States voted 29 to 16 for 90% on 23 September 2026. The National Council committee narrowly backed 90%, and the plenary debate was moved from December 2026 to spring 2027. Check the current stage before quoting it.' },
    { kind: 'scenario', q: 'An interviewer asks: “Which system did Credit Suisse clients get migrated onto, and what went wrong?” What is the best answer?', options: ['Name the platform and list the defects you saw', 'Refuse to say anything about the integration', 'Give the public outline (clients moved to UBS platforms, completed March 2026), say details are confidential, then explain how you would design and reconcile a large migration in general', 'Guess, since the interviewer cannot check'], answer: 2, explain: 'Public facts plus general engineering judgement show both knowledge and discretion. Internal detail is confidential; a flat refusal wastes the chance to show how you think about cut-over, reconciliation and rollback.' },
    { kind: 'concept', q: 'Why does the firm publish both reported and underlying profit?', options: ['Underlying is the audited figure', 'Reported follows IFRS; underlying removes items such as integration costs so that the run-rate of the business is visible', 'Reported is in CHF and underlying in USD', 'They are the same number rounded differently'], answer: 1, explain: 'FY2025: reported profit before tax USD 8,853m, underlying USD 11,729m. Underlying is a non-GAAP measure defined by management; it is useful for trends but must never be mixed with reported figures in one calculation.' }
  ],
  interview: [
    { q: 'Tell me about the business of the bank you worked for.', a: '<p><b>Template.</b> Use this only if you worked there, and replace every example with what you really did.</p><p>Use a three-part answer: the firm, the division, your system.</p><ul><li><b>Firm:</b> “UBS is a Swiss-headquartered bank built around wealth management. It reports four business divisions plus a run-off unit. Wealth management brings in about half the revenue; invested assets are a little over seven trillion dollars.”</li><li><b>Division:</b> one sentence on what your division sells and how it earns (fees on assets, interest margin, commissions, trading and advisory).</li><li><b>Your system:</b> where it sits in the flow (for example order capture, position keeping, payments, risk, client reporting), the scale in orders of magnitude, the constraints (regulation, end-of-day, multi-entity), and what you personally built.</li></ul>', lvl: 'core' },
    { q: 'How does a wealth manager make money?', a: '<p>Three streams, which the firm reports separately for Global Wealth Management:</p><ul><li><b>Recurring net fee income:</b> a percentage of invested assets for advice, discretionary mandates and custody. It rises and falls with markets and net new assets.</li><li><b>Net interest income:</b> the margin between what clients earn on deposits and what the bank earns on loans (Lombard loans, mortgages) and on placing the money.</li><li><b>Transaction-based income:</b> commissions and spreads when clients trade, buy structured products or convert currency.</li></ul><p>The general mechanics are on <a href="bank-wealth-management.html">wealth management and Lombard lending</a>.</p>', fu: 'Which stream is most sensitive to interest rates, and which to market levels?', lvl: 'core' },
    { q: 'What is the difference between invested assets, total assets and risk-weighted assets?', a: '<p><b>Invested assets</b> are client assets (USD 7.3trn at 30 September 2026); they drive fees. <b>Total assets</b> are the bank’s own balance sheet (USD 1,617bn at 31 December 2025). <b>Risk-weighted assets</b> are the balance sheet and off-balance-sheet exposures after weighting each by its risk; capital ratios divide by them. A CET1 ratio of 14.7% means CET1 capital equals 14.7% of risk-weighted assets, not of total assets; the leverage ratio (4.6% CET1 leverage at the same date) is the unweighted check.</p>', lvl: 'core' },
    { q: 'Walk me through the Credit Suisse acquisition in public facts.', a: '<ul><li><b>19 March 2023:</b> announced after a loss of confidence in Credit Suisse, under Swiss emergency law, with liquidity support from the Swiss National Bank and a federal guarantee. All-share deal worth about CHF 3bn (one UBS share for 22.48 Credit Suisse shares). FINMA ordered Credit Suisse’s AT1 bonds, about CHF 16bn, written off; that order is still being litigated.</li><li><b>12 June 2023:</b> acquisition completed. The federal guarantees were ended by UBS in August 2023.</li><li><b>31 May 2024:</b> UBS AG and Credit Suisse AG merged. <b>7 June 2024:</b> single US intermediate holding company. <b>1 July 2024:</b> the Swiss entities merged.</li><li><b>2024 to March 2026:</b> client accounts moved to UBS platforms, first outside Switzerland, then the Swiss-booked clients. On 18 March 2026 the firm announced that all former Credit Suisse clients had been migrated.</li><li><b>3Q26:</b> USD 13.2bn of gross cost savings delivered, USD 13.7bn expected in total; integration expected to be substantially complete by end-2026, with legacy infrastructure being decommissioned.</li></ul>', fu: 'Why merge legal entities before migrating clients?', lvl: 'core' },
    { q: 'What does a bank integration involve for engineers, in general terms?', a: '<p>Without any internal detail, the generic shape is:</p><ul><li><b>Legal-entity merger first</b>, so that one balance sheet, one set of licences and one contract party exist. Systems can still be two.</li><li><b>Data mapping:</b> client, account, product and instrument identifiers from the source model to the target model, with a cross-reference kept for years for audit and disputes.</li><li><b>Waves:</b> migrate cohorts over weekends, with dress rehearsals, a go/no-go checklist and a fallback.</li><li><b>Reconciliation:</b> cash and security positions must match to the cent and the unit before and after; valuation within documented tolerances.</li><li><b>Dual running and decommissioning:</b> interfaces, regulatory reports and archives must keep working until the old platform is switched off; retention law means archives outlive the systems.</li></ul><p>Good vocabulary: cut-over, cohort, idempotent load, reconciliation break, golden source, decommission.</p>', fu: 'How do you make a migration load idempotent?', lvl: 'deep' },
    { q: 'Explain the Swiss capital debate and why foreign subsidiaries matter.', a: '<p>The Swiss parent bank owns its foreign subsidiaries; their value is an asset in the parent’s books. If a subsidiary loses value in a crisis, the parent’s capital shrinks just when it is needed. Today the parent backs these participations with roughly 45% CET1 (other capital instruments may be used on top). The Federal Council’s bill of 22 April 2026 asks for <b>100%</b> CET1 backing; the Council of States voted for <b>90%</b> on 23 September 2026; the National Council will debate it in spring 2027. The firm has publicly estimated the full proposal at around USD 20bn of extra CET1 and the 90% variant at about USD 16bn (press reports of its 2026 statements; check the latest). The firm argues this harms competitiveness; the government, FINMA and the SNB argue that Credit Suisse showed the parent was too thinly capitalised.</p><p>Concepts: <a href="bank-risk-capital.html">CET1, going-concern and gone-concern capital</a>.</p>', fu: 'What options does a bank have to meet a higher requirement?', lvl: 'deep' },
    { q: 'Who regulates UBS?', a: '<ul><li><b>FINMA</b> (Swiss Financial Market Supervisory Authority): consolidated supervisor and resolution authority.</li><li><b>Swiss National Bank:</b> designates systemically important banks, oversees financial stability, lender of last resort.</li><li><b>United States:</b> the Federal Reserve supervises the US intermediate holding company; the SEC and FINRA the broker-dealer and adviser business; the shares are SEC-registered (annual report on Form 20-F).</li><li><b>United Kingdom:</b> the PRA and FCA for the London branch and UK entities.</li><li><b>EU:</b> the ECB with BaFin for UBS Europe SE.</li><li>Plus local regulators in each booking centre, for example MAS in Singapore and the HKMA and SFC in Hong Kong.</li></ul><p>For a system this means several rule sets at once: reporting formats, data-location rules and record retention differ by legal entity.</p>', lvl: 'core' },
    { q: 'What is the too-big-to-fail regime?', a: '<p>Introduced in Swiss law after 2008 and in force since 2012. A systemically important bank must (1) hold more <b>going-concern</b> capital than ordinary banks, (2) hold <b>gone-concern</b> loss-absorbing debt that can be converted to equity in a resolution (bail-in), (3) maintain a Swiss <b>emergency plan</b> so that domestic deposits, payments and lending continue, and (4) be <b>resolvable</b> globally. The Credit Suisse case in March 2023 was handled by a takeover rather than by resolution, which is why the regime is being revised: a parliamentary inquiry reported in December 2024, and the Federal Council published its package of measures on 6 June 2025.</p>', fu: 'What is the difference between bail-in and bail-out?', lvl: 'deep' },
    { q: 'Give the short public history: how did the firm become a wealth manager?', a: '<ul><li><b>1998:</b> Union Bank of Switzerland and Swiss Bank Corporation merge to form UBS. <b>2000:</b> it buys the US broker PaineWebber, the root of its US wealth business.</li><li><b>2007 to 2008:</b> heavy losses on US mortgage securities. In October 2008 the Swiss Confederation bought CHF 6bn of mandatory convertible notes and the Swiss National Bank set up a stabilisation fund to take over illiquid assets. The Confederation sold its stake in 2009; UBS bought the fund back in 2013.</li><li><b>From 2011 to 2012:</b> the investment bank was shrunk, especially fixed income, and the firm was rebuilt around wealth management with a cap on investment-bank resources.</li><li><b>2023:</b> Credit Suisse.</li></ul>', lvl: 'core' },
    { q: 'What has the firm said publicly about technology?', a: '<p>Only quote what was published. Microsoft and UBS announced in October 2022 an expansion of their cloud partnership, with the stated plan to run more than half of the bank’s applications on Azure within five years. In early 2025 the two companies publicly described AI assistants for client advisers built on Azure AI services. The annual report describes technology spending and the integration programme at headline level. Anything more specific than the public statements is not yours to share; say “the company has publicly said” and stop there.</p>', lvl: 'core' },
    { q: 'How should you talk about having worked there?', a: '<p><b>Template.</b> Use this only if you worked there, and replace every example with what you really did.</p><p><b>Safe and strong:</b> the business your system served; the regulatory constraints (multi-entity, multi-jurisdiction, audit, record retention, end-of-day deadlines); scale in rounded orders of magnitude; the engineering problems (consistency, reconciliation, idempotent processing, migration, resilience); your own decisions and their results; what working inside a regulated change process taught you.</p><p><b>Not to say:</b> client names or anything that identifies a client; internal system or project names; architecture diagrams; incident details; unpublished numbers; security controls; opinions presented as inside knowledge about the integration. If asked, answer: “That detail is confidential, but here is how I would approach that problem in general.”</p>', lvl: 'core' },
    { q: 'Who are the peers, in one line?', a: '<p>In wealth management: Morgan Stanley, JPMorgan, Bank of America (Merrill), Goldman Sachs, HSBC, and the Swiss private banks Julius Baer, Pictet and Lombard Odier. In Swiss retail and corporate banking: the cantonal banks, Raiffeisen and PostFinance. The <a href="cmp-banking.html">banking comparison page</a> gives one distinguishing line for each and compares the Swiss, EU, US and Indian markets.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><p>Public sources, read in December 2026. Refresh them after each quarterly result.</p><ul><li><a href="https://www.ubs.com/global/en/investor-relations/press-releases/overview-news-display-ndp/en-20260204-4q25-quarterly-result.html" target="_blank" rel="noopener">UBS fourth-quarter and full-year 2025 results (4 February 2026)</a>: FY2025 revenue, expenses, profit, CET1, divisional results.</li><li><a href="https://www.ubs.com/content/dam/assets/cc/investor-relations/quarterlies/2025/4q25/full-report-ubs-group-consolidated-4q25.pdf" target="_blank" rel="noopener">UBS Group 4Q25 report</a> and <a href="https://www.ubs.com/content/dam/assets/cc/investor-relations/annual-report/2025/annual-report-ubs-group-2025.pdf" target="_blank" rel="noopener">Annual Report 2025</a>: total assets and personnel at 31 December 2025.</li><li><a href="https://www.ubs.com/global/en/our-firm/our-employees/our-workforce/" target="_blank" rel="noopener">UBS, Our workforce in a nutshell</a>: headcount at 31 December 2025.</li><li><a href="https://www.ubs.com/global/en/media/display-page-ndp/en-20260729-2q26-quarterly-result.html" target="_blank" rel="noopener">UBS second-quarter 2026 results (29 July 2026)</a>: invested assets and CET1 at 30 June 2026.</li><li><a href="https://www.sec.gov/Archives/edgar/data/0001610520/000161052026000106/edgar3q26ubsgroup.htm" target="_blank" rel="noopener">UBS Group 3Q26 report, Form 6-K</a>, with <a href="https://www.finews.com/news/english-news/74187-ubs-q3-results-integration-cs-switzerland-gwm-investmentbanking-switzerland" target="_blank" rel="noopener">finews</a> and <a href="https://www.privatebankerinternational.com/news/ubs-third-quarter-2026-pre-tax-profit/" target="_blank" rel="noopener">Private Banker International</a> coverage: 3Q26 profit, CET1, cost savings.</li><li><a href="https://www.ubs.com/global/en/media/display-page-ndp/en-20260318-client-migration.html" target="_blank" rel="noopener">UBS media release on client migration (18 March 2026)</a>; <a href="https://www.ubs.com/global/en/media/display-page-ndp/en-20240531-pbm.html" target="_blank" rel="noopener">merger of UBS AG and Credit Suisse AG (31 May 2024)</a>; <a href="https://www.ubs.com/global/en/media/display-page-ndp/en-20240611-ihc.html" target="_blank" rel="noopener">US intermediate holding company (June 2024)</a>.</li><li><a href="https://www.admin.ch/en/newnsb/_9e8qd5sXEzLww7dK3H_9" target="_blank" rel="noopener">Swiss Federal Council: dispatch and Capital Adequacy Ordinance (22 April 2026)</a> and the <a href="https://www.efd.admin.ch/dam/en/sd-web/9Yl45auQWYyV/tbtf-faq-en.pdf" target="_blank" rel="noopener">Federal Department of Finance too-big-to-fail FAQ</a>.</li><li><a href="https://www.swissinfo.ch/eng/finance-banking/swiss-senate-backs-90-cet1-capital-backing-for-ubs/92104300" target="_blank" rel="noopener">swissinfo: Council of States vote (September 2026)</a>; <a href="https://www.parlament.ch/de/services/news/Seiten/2026/20261211150659176194158159026_bsd123.aspx" target="_blank" rel="noopener">Swiss Parliament news (11 December 2026)</a> on the postponed National Council debate.</li><li><a href="https://news.microsoft.com/source/2022/10/20/ubs-and-microsoft-announce-landmark-expansion-of-cloud-partnership/" target="_blank" rel="noopener">Microsoft and UBS cloud partnership announcement (20 October 2022)</a>; <a href="https://news.microsoft.com/de-ch/2025/02/10/ubs-and-microsoft-partner-to-advance-ai-in-banking/" target="_blank" rel="noopener">Microsoft Switzerland on AI with UBS (February 2025)</a>.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Segment reporting that must tie (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.List;

// What a listed bank publishes every quarter: one row per segment, per period, per basis.
enum Basis { REPORTED, UNDERLYING }          // never add figures across bases

sealed interface Segment permits BusinessDivision, RunOff, GroupItems {}
record BusinessDivision(String name) implements Segment {}   // GWM, P&C, AM, IB
record RunOff(String name) implements Segment {}             // Non-core and Legacy
record GroupItems() implements Segment {}                    // central costs, eliminations

record SegmentResult(Segment segment, String period, Basis basis,
                     BigDecimal revenuesUsdM, BigDecimal pbtUsdM) {}

final class GroupReconciliation {
    static final BigDecimal ROUNDING_TOLERANCE = new BigDecimal("2");

    /** Published lines are rounded, so allow a tolerance; anything larger is a data error. */
    static void check(List<SegmentResult> rows, BigDecimal publishedGroupPbt) {
        long bases = rows.stream().map(SegmentResult::basis).distinct().count();
        if (bases != 1) throw new IllegalArgumentException("mixed reported/underlying rows");
        boolean hasGroupItems = rows.stream().anyMatch(r -> r.segment() instanceof GroupItems);
        if (!hasGroupItems) throw new IllegalStateException("Group Items missing: segments cannot tie");

        BigDecimal sum = rows.stream().map(SegmentResult::pbtUsdM)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.subtract(publishedGroupPbt).abs().compareTo(ROUNDING_TOLERANCE) > 0)
            throw new IllegalStateException("segments " + sum + " != group " + publishedGroupPbt);
    }
}
// FY2025 reported PBT, USD m: 5207 + 2497 + 719 + 2819 - 1199 - 1190 = 8853 (published: 8853)`, note: 'Sealed types make “Group Items” impossible to forget: a switch over <code>Segment</code> must handle it. The basis check stops the classic error of mixing reported and underlying.' },
    { title: 'Published figures with period, basis and source (SQL)', lang: 'sql', code: `-- Every public figure is a fact about a period, on a basis, from a source, read on a date.
create table published_figure (
  entity       text    not null,            -- 'UBS Group AG' or 'UBS AG': never mix
  metric       text    not null,            -- 'invested_assets', 'cet1_ratio', 'pbt', ...
  segment      text    not null default 'GROUP',
  period_end   date    not null,
  period_type  text    not null check (period_type in ('FY','Q','POINT')),
  basis        text    not null check (basis in ('REPORTED','UNDERLYING','NA')),
  value        numeric(20,4) not null,
  unit         text    not null,            -- 'USD m', 'USD bn', '%'
  source_url   text    not null,
  retrieved_on date    not null,
  primary key (entity, metric, segment, period_end, period_type, basis)
);

insert into published_figure values
 ('UBS Group AG','revenues','GROUP','2025-12-31','FY','REPORTED',49573,'USD m','https://www.ubs.com/...4q25...','2026-12-27'),
 ('UBS Group AG','pbt','GROUP','2025-12-31','FY','REPORTED',8853,'USD m','https://www.ubs.com/...4q25...','2026-12-27'),
 ('UBS Group AG','pbt','GROUP','2025-12-31','FY','UNDERLYING',11729,'USD m','https://www.ubs.com/...4q25...','2026-12-27'),
 ('UBS Group AG','cet1_ratio','GROUP','2026-09-30','POINT','NA',14.7,'%','https://www.sec.gov/...3q26...','2026-12-27');

-- latest value per metric, and how old it is: drives a "stale figure" warning
select distinct on (entity, metric, segment, basis)
       entity, metric, segment, basis, value, unit, period_end,
       current_date - period_end as age_days
from   published_figure
order  by entity, metric, segment, basis, period_end desc;`, note: 'The same shape works for any company page: period, basis, entity and source are part of the key, so a figure can never be quoted without them.' },
    { title: 'A rule with a legislative status (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

// Capital rules change by law. Model the stage, not just the number.
enum Stage { IN_FORCE, BILL_IN_PARLIAMENT, CONSULTATION }

record ParticipationRule(String jurisdiction, BigDecimal cet1Share,
                         Stage stage, Optional<LocalDate> effectiveFrom, String sourceNote) {}

final class ParticipationCapital {
    /** CET1 the parent must hold against the carrying value of foreign subsidiaries. */
    static BigDecimal required(BigDecimal carryingValue, ParticipationRule rule) {
        return carryingValue.multiply(rule.cet1Share());
    }

    /** Planning systems run scenarios on proposals; regulatory reporting may use only rules in force. */
    static ParticipationRule forReporting(ParticipationRule... candidates) {
        for (ParticipationRule r : candidates)
            if (r.stage() == Stage.IN_FORCE) return r;
        throw new IllegalStateException("no rule in force");
    }
}
// Status at December 2026 (Switzerland): about 45% CET1 in force; 100% proposed by the
// Federal Council (22 April 2026); 90% voted by the Council of States (23 September 2026);
// National Council debate scheduled for spring 2027. No effective date exists yet.`, note: 'An <code>Optional</code> effective date is honest: a proposal has none. Hard-coding 90% or 100% today would be a guess about parliament.' }
  ]
});
